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

// 通知する開拓力の閾値 (上限300のうち280 = 上限のおよそ2時間前)
const STAMINA_THRESHOLD = 280;

// 開拓力は6分 (360秒) で1ポイント回復する
const STAMINA_RECOVER_INTERVAL_SEC = 6 * 60;

// 閾値到達後、開拓力の消費 (周期リセット) を検知するためのポーリング間隔
const POLL_INTERVAL_SEC = 60 * 60;

// 開拓力の取得に失敗した場合のリトライ間隔
const FETCH_RETRY_INTERVAL_SEC = 10 * 60;

// DB上に保持する状態は常にこの単一行 (シングルトン) を使う
const STATE_ID = 1;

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

  // 閾値到達までの残りポイント
  const remainingPoints = STAMINA_THRESHOLD - note.current_stamina;

  if (remainingPoints > 0) {
    // 未到達: 到達予定時刻まで直接待機する (消費されない限り前倒しにはならないため)
    const waitSec = remainingPoints * STAMINA_RECOVER_INTERVAL_SEC;
    logger.info({ waitSec }, "Waiting until hsr stamina reaches threshold");
    await setTimeout(waitSec * 1000);
    return;
  }

  // 到達済み: 通知し、以降は消費を検知するため一定間隔でポーリングする
  await notifyStaminaThreshold(webhookClient, note);
  await setTimeout(POLL_INTERVAL_SEC * 1000);
};

const notifyStaminaThreshold = async (
  webhookClient: WebhookClient,
  note: ExtendedHSRNote,
): Promise<void> => {
  const logger = getLogger();

  const fullTs = new Date(note.stamina_full_ts * 1000);

  const state = await prisma.hsrStaminaAlertState.findUnique({
    where: { id: STATE_ID },
  });

  // 前回通知時と到達予定時刻が同じ場合、同じ周期内での通知済みとみなしスキップする
  if (state?.notifiedStaminaFullTs?.getTime() === fullTs.getTime()) {
    logger.info("Skipping to notify hsr stamina threshold: already notified");
    return;
  }

  const message = await sendAlert(webhookClient, note);

  await prisma.hsrStaminaAlertState.upsert({
    where: { id: STATE_ID },
    update: { notifiedStaminaFullTs: fullTs },
    create: { id: STATE_ID, notifiedStaminaFullTs: fullTs },
  });

  logger.info({ messageId: message.id }, "Notified hsr stamina threshold");
};

const sendAlert = (webhookClient: WebhookClient, note: ExtendedHSRNote) => {
  return webhookClient.send(
    `⚡ 開拓力が ${STAMINA_THRESHOLD.toFixed()} に到達しました。上限 (${note.max_stamina.toFixed()}) まで <t:${note.stamina_full_ts.toFixed()}:R> です`,
  );
};
