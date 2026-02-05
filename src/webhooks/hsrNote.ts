import { hsr } from "@/domain/hoyolab";
import { getLogger } from "@/lib/context";
import { wrapCronJob } from "@/lib/contextHelper";
import { DiscordWebhook } from "@/types/chino";
import { CronJob } from "cron";
import { WebhookClient } from "discord.js";
import { IHSRNote } from "node-hoyolab";
import { setTimeout } from "node:timers/promises";

export const webhook: DiscordWebhook = {
  execute: (webhookClient) => {
    CronJob.from({
      cronTime: "0 0 */1 * * *", // 1時間おきに実行
      onTick: wrapCronJob("HsrNote", async () => {
        try {
          const logger = getLogger();

          const hsrNote = await hsr.record.note();
          logger.info({ hsrNote }, "Fetched HSR note.");

          // 依頼の通知
          void notifyExpedition(webhookClient, hsrNote);
        } catch (err) {
          await webhookClient.send(
            "【スタレ】リアルタイム便箋の取得に失敗しました",
          );
          throw err;
        }
      }),
      start: true,
    });
  },
};

let expeditionNotified = false;

const notifyExpedition = async (
  webhookClient: WebhookClient,
  hsrNote: IHSRNote,
): Promise<void> => {
  const logger = getLogger();

  // 依頼の残り時間の最小値を取得 (sec)
  const remainingTime = hsrNote.expeditions.reduce((min, expedition) => {
    const time = expedition.remaining_time;
    return Math.min(min, time);
  }, Infinity);

  // 完了済みで通知を送信済みの場合、何もしない
  if (remainingTime === 0 && expeditionNotified) {
    logger.info("HSR: Expedition already notified. Skipping.");
    return;
  }

  // 残り時間が1時間未満の場合、完了を待って通知を送信
  if (remainingTime < 1 * 60 * 60) {
    logger.info(
      "HSR: Expedition will complete in less than 1 hour. Waiting to notify.",
    );
    expeditionNotified = true;
    await setTimeout(remainingTime * 1000);
    await webhookClient.send("【スタレ】依頼が完了しました");
    logger.info("HSR: Expedition completion notified.");
    return;
  }

  // 残り時間が2時間未満の場合、完了時刻を通知
  if (remainingTime < 2 * 60 * 60) {
    logger.info(
      "HSR: Expedition will complete in less than 2 hours. Notifying completion time.",
    );
    expeditionNotified = true;
    const timestamp = Date.now() / 1000 + remainingTime;
    await webhookClient.send(
      `【スタレ】依頼が <t:${timestamp.toFixed()}:t> に完了します`,
    );
    logger.info("HSR: Expedition completion time notified.");
  }

  expeditionNotified = false;
  logger.info("HSR: Expedition not ready soon. Skipping notification.");
};
