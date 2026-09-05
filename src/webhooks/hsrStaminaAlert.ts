import { getLogger } from "@/lib/context";
import { wrapCronJob } from "@/lib/contextHelper";
import { ExtendedHSRNote, hsr } from "@/lib/hoyolab";
import { prisma } from "@/lib/prisma";
import { DiscordWebhook } from "@/types/chino";
import { WebhookClient } from "discord.js";
import { setTimeout } from "node:timers/promises";

// 全ての閾値に到達済みの場合、開拓力の消費 (周期リセット) を検知するためのポーリング間隔
const POLL_INTERVAL_SEC = 60 * 60;

// 開拓力の取得に失敗した場合のリトライ間隔
const FETCH_RETRY_INTERVAL_SEC = 10 * 60;

// DB上に保持する状態は常にこの単一行 (シングルトン) を使う
const STATE_ID = 1;

interface StaminaThreshold {
  key: "twoHour" | "tenMinute";
  // 上限到達の何秒前に通知するか
  secBeforeFull: number;
  buildMessage: (note: ExtendedHSRNote) => string;
}

// 上限到達が早い順 (残り時間が長い順) に並べる
const STAMINA_THRESHOLDS: StaminaThreshold[] = [
  {
    key: "twoHour",
    secBeforeFull: 2 * 60 * 60,
    buildMessage: (note) =>
      `⚡ 開拓力の回復完了まで残り2時間です。回復完了: <t:${note.stamina_full_ts.toFixed()}:t>`,
  },
  {
    key: "tenMinute",
    secBeforeFull: 10 * 60,
    buildMessage: (note) =>
      `⚡ 開拓力の回復完了まで残り10分です。回復完了: <t:${note.stamina_full_ts.toFixed()}:t>`,
  },
];

export const webhook: DiscordWebhook = {
  execute: (webhookClient) => {
    void runStaminaAlertLoop(webhookClient);
  },
};

const runStaminaAlertLoop = async (
  webhookClient: WebhookClient,
): Promise<void> => {
  for (;;) {
    await wrapCronJob("HsrStaminaAlert", () => tick(webhookClient))();
  }
};

const tick = async (webhookClient: WebhookClient): Promise<void> => {
  const logger = getLogger();

  let note: ExtendedHSRNote;
  try {
    const rawNote = await hsr.record.note();
    note = rawNote as ExtendedHSRNote;
    logger.info({ hsrNote: note }, "Fetched hsr note");
  } catch (err) {
    logger.error({ err }, "Failed to fetch hsr note");
    await webhookClient.send("【スタレ】開拓力の取得に失敗しました");
    await setTimeout(FETCH_RETRY_INTERVAL_SEC * 1000);
    return;
  }

  // 上限到達までの残り時間 (サーバー側で計算済みの正確な値をそのまま使う)
  const secondsUntilFull = note.stamina_recover_time;

  for (const threshold of STAMINA_THRESHOLDS) {
    if (secondsUntilFull > threshold.secBeforeFull) {
      // 未到達: 到達予定時刻まで直接待機する (消費されない限り前倒しにはならないため)
      const waitSec = secondsUntilFull - threshold.secBeforeFull;
      logger.info(
        { waitSec, threshold: threshold.key },
        "Waiting until hsr stamina reaches threshold",
      );
      await setTimeout(waitSec * 1000);
      return;
    }

    // 到達済み: 通知する (同一周期内で通知済みの場合はスキップ)
    await notifyStaminaThreshold(webhookClient, note, threshold);
  }

  // 全ての閾値に到達済み: 消費を検知するため一定間隔でポーリングする
  await setTimeout(POLL_INTERVAL_SEC * 1000);
};

const notifyStaminaThreshold = async (
  webhookClient: WebhookClient,
  note: ExtendedHSRNote,
  threshold: StaminaThreshold,
): Promise<void> => {
  const logger = getLogger();

  const fullTs = new Date(note.stamina_full_ts * 1000);

  const state = await prisma.hsrStaminaAlertState.findUnique({
    where: { id: STATE_ID },
  });
  const notifiedFullTs =
    threshold.key === "twoHour"
      ? state?.notified2hFullTs
      : state?.notified10mFullTs;

  // API が返す stamina_recover_time は整数秒に丸められているため、同一周期内でも
  // ポーリングのたびに逆算した stamina_full_ts が数秒程度ブレることがある。
  // 実際の回復周期同士は (最短でも数分以上) 十分に離れているため、この誤差を
  // 吸収しつつ別周期の到達を見逃さない範囲で許容誤差を設ける。
  const FULL_TS_JITTER_TOLERANCE_MS = 60 * 1000;

  // 開拓力が既に上限到達済み (stamina_recover_time === 0) の間は、API が返す
  // stamina_full_ts が本物の到達予定時刻ではなく「現在時刻」に置き換わり続けるため、
  // 到達予定時刻の比較による同一周期判定ができない。この場合は一度でも通知済みであれば
  // 上限到達が続く限り再通知しない。開拓力が消費され新たな回復サイクルが始まれば
  // stamina_recover_time > 0 に戻り、通常の到達予定時刻比較による判定に切り替わる。
  const alreadyNotified =
    notifiedFullTs != null &&
    (note.stamina_recover_time === 0 ||
      Math.abs(notifiedFullTs.getTime() - fullTs.getTime()) <=
        FULL_TS_JITTER_TOLERANCE_MS);

  if (alreadyNotified) {
    logger.info(
      { threshold: threshold.key },
      "Skipping to notify hsr stamina threshold: already notified",
    );
    return;
  }

  const message = await webhookClient.send(threshold.buildMessage(note));

  const updateData =
    threshold.key === "twoHour"
      ? { notified2hFullTs: fullTs }
      : { notified10mFullTs: fullTs };
  await prisma.hsrStaminaAlertState.upsert({
    where: { id: STATE_ID },
    update: updateData,
    create: { id: STATE_ID, ...updateData },
  });

  logger.info(
    { messageId: message.id, threshold: threshold.key },
    "Notified hsr stamina threshold",
  );
};
