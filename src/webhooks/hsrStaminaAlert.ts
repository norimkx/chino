import { getLogger } from "@/lib/context";
import { wrapCronJob } from "@/lib/contextHelper";
import { hsr } from "@/lib/hoyolab";
import { prisma } from "@/lib/prisma";
import { DiscordWebhook } from "@/types/chino";
import { WebhookClient } from "discord.js";
import { IHSRNote } from "node-hoyolab";
import { setTimeout } from "node:timers/promises";

interface ExtendedHSRNote extends IHSRNote {
  stamina_full_ts: number;
}

// 開拓力は6分 (360秒) で1ポイント回復する
const STAMINA_RECOVER_INTERVAL_SEC = 6 * 60;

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
      `⚡ 開拓力が上限まで残り2時間になりました。上限 (${note.max_stamina.toFixed()}) まで <t:${note.stamina_full_ts.toFixed()}:R> です`,
  },
  {
    key: "tenMinute",
    secBeforeFull: 10 * 60,
    buildMessage: (note) =>
      `⚡ 開拓力が上限まで残り10分になりました。上限 (${note.max_stamina.toFixed()}) まで <t:${note.stamina_full_ts.toFixed()}:R> です`,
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

  // 上限到達までの残り時間
  const secondsUntilFull =
    (note.max_stamina - note.current_stamina) * STAMINA_RECOVER_INTERVAL_SEC;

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

  // 前回通知時と到達予定時刻が同じ場合、同じ周期内での通知済みとみなしスキップする
  if (notifiedFullTs?.getTime() === fullTs.getTime()) {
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
