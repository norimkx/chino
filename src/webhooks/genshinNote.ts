import { genshin } from "@/domain/hoyolab";
import { getLogger } from "@/lib/context";
import { wrapCronJob } from "@/lib/contextHelper";
import { DiscordWebhook } from "@/types/chino";
import { CronJob } from "cron";
import { WebhookClient } from "discord.js";
import { IGenshinDailyNote } from "node-hoyolab";
import { setTimeout } from "node:timers/promises";

export const webhook: DiscordWebhook = {
  execute: (webhookClient) => {
    CronJob.from({
      cronTime: "0 0 */1 * * *", // 1時間おきに実行
      onTick: wrapCronJob("GenshinNote", async () => {
        try {
          const logger = getLogger();

          const dailyNote = await genshin.record.dailyNote();
          logger.info({ dailyNote }, "Fetched Genshin daily note.");

          // 探索派遣の通知
          void notifyExpedition(webhookClient, dailyNote);

          // 参量物質変化器の通知
          void notifyTransformer(webhookClient, dailyNote);
        } catch (err) {
          await webhookClient.send(
            "【原神】リアルタイムノートの取得に失敗しました",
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
  dailyNote: IGenshinDailyNote,
): Promise<void> => {
  const logger = getLogger();

  // 探索派遣の残り時間の最小値を取得 (sec)
  const remainedTime = dailyNote.expeditions.reduce((min, expedition) => {
    const time = parseInt(expedition.remained_time);
    return Math.min(min, time);
  }, Infinity);

  // 完了済みで通知を送信済みの場合、何もしない
  if (remainedTime === 0 && expeditionNotified) {
    logger.info("Genshin: Expedition already notified. Skipping.");
    return;
  }

  // 残り時間が1時間未満の場合、完了を待って通知を送信
  if (remainedTime < 1 * 60 * 60) {
    logger.info(
      "Genshin: Expedition will complete in less than 1 hour. Waiting to notify.",
    );
    expeditionNotified = true;
    await setTimeout(remainedTime * 1000);
    await webhookClient.send("【原神】探索派遣が完了しました");
    logger.info("Genshin: Expedition completion notified.");
    return;
  }

  // 残り時間が2時間未満の場合、完了時刻を通知
  if (remainedTime < 2 * 60 * 60) {
    logger.info(
      "Genshin: Expedition will complete in less than 2 hours. Notifying completion time.",
    );
    const timestamp = Date.now() / 1000 + remainedTime;
    await webhookClient.send(
      `【原神】探索派遣が <t:${timestamp.toFixed()}:t> に完了します`,
    );
    logger.info("Genshin: Expedition completion time notified.");
  }

  expeditionNotified = false;
  logger.info("Genshin: Expedition not ready soon. Skipping notification.");
};

const notifyTransformer = async (
  webhookClient: WebhookClient,
  dailyNote: IGenshinDailyNote,
): Promise<void> => {
  const logger = getLogger();

  const recoveryTime = dailyNote.transformer.recovery_time;

  if (recoveryTime.Day > 0 || recoveryTime.Hour > 1 || recoveryTime.reached) {
    logger.info("Genshin: Transformer not ready soon. Skipping notification.");
    return;
  }

  if (recoveryTime.Hour === 0) {
    logger.info(
      "Genshin: Transformer will be ready in less than 1 hour. Waiting to notify.",
    );
    const delay = recoveryTime.Minute * 60 + recoveryTime.Second;
    await setTimeout(delay * 1000);
    await webhookClient.send("【原神】参量物質変化器が使用可能になりました");
    logger.info("Genshin: Transformer availability notified.");
    return;
  }

  if (recoveryTime.Hour === 1) {
    logger.info(
      "Genshin: Transformer will be ready in about 1 hour. Notifying.",
    );
    await webhookClient.send(
      `【原神】参量物質変化器が約1時間後に使用可能になります`,
    );
    logger.info("Genshin: Transformer 1-hour notification sent.");
    return;
  }
};
