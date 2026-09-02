import { getLogger } from "@/lib/context";
import { wrapCronJob } from "@/lib/contextHelper";
import { hsr } from "@/lib/hoyolab";
import { DiscordWebhook } from "@/types/chino";
import { CronJob } from "cron";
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

export const webhook: DiscordWebhook = {
  execute: (webhookClient) => {
    CronJob.from({
      cronTime: "0 0 */1 * * *", // 1時間おきに実行
      onTick: wrapCronJob("HsrStaminaAlert", async () => {
        const logger = getLogger();

        try {
          const rawNote = await hsr.record.note();
          const hsrNote = rawNote as ExtendedHSRNote;
          logger.info({ hsrNote }, "Fetched hsr note");

          await notifyStaminaThreshold(webhookClient, hsrNote);
        } catch (err) {
          await webhookClient.send("【スタレ】開拓力の取得に失敗しました");
          throw err;
          // エラーログはラップ関数側で出力する
        }
      }),
      start: true,
    });
  },
};

let staminaNotified = false;

const notifyStaminaThreshold = async (
  webhookClient: WebhookClient,
  note: ExtendedHSRNote,
): Promise<void> => {
  const logger = getLogger();

  // 閾値未満に戻っていたら (消費されたら) 通知済みフラグをリセット
  if (note.current_stamina < STAMINA_THRESHOLD) {
    staminaNotified = false;
  }

  // 既に閾値に到達済みで通知済みの場合、何もしない
  if (note.current_stamina >= STAMINA_THRESHOLD && staminaNotified) {
    logger.info("Skipping to notify hsr stamina threshold: notified");
    return;
  }

  // 閾値到達までの残り時間を計算 (sec)
  const remainingPoints = STAMINA_THRESHOLD - note.current_stamina;
  const remainingTime = remainingPoints * STAMINA_RECOVER_INTERVAL_SEC;

  // 既に閾値に到達している場合、即座に通知
  if (remainingTime <= 0) {
    staminaNotified = true;
    const message = await sendAlert(webhookClient, note);
    logger.info({ messageId: message.id }, "Notified hsr stamina threshold");
    return;
  }

  // 次回チェックまでに到達する場合、到達を待って通知
  if (remainingTime < 60 * 60) {
    logger.info({ remainingTime }, "Waiting to notify hsr stamina threshold");
    staminaNotified = true;
    await setTimeout(remainingTime * 1000);

    // 待機中に開拓力が消費されている可能性があるため、最新の状態を再取得して確認
    const latestNote = (await hsr.record.note()) as ExtendedHSRNote;
    if (latestNote.current_stamina < STAMINA_THRESHOLD) {
      logger.info(
        { currentStamina: latestNote.current_stamina },
        "Skipping to notify hsr stamina threshold: stamina consumed while waiting",
      );
      staminaNotified = false;
      return;
    }

    const message = await sendAlert(webhookClient, latestNote);
    logger.info({ messageId: message.id }, "Notified hsr stamina threshold");
    return;
  }

  logger.info(
    { remainingTime },
    "Skipping to notify hsr stamina threshold: not ready",
  );
};

const sendAlert = (webhookClient: WebhookClient, note: ExtendedHSRNote) => {
  return webhookClient.send(
    `⚡ 開拓力が ${STAMINA_THRESHOLD.toFixed()} に到達しました。上限 (${note.max_stamina.toFixed()}) まで <t:${note.stamina_full_ts.toFixed()}:R> です`,
  );
};
