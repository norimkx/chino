import { getLogger } from "@/lib/context";
import { wrapCronJob } from "@/lib/contextHelper";
import { genshin } from "@/lib/hoyolab";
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
        const logger = getLogger();

        try {
          const genshinNote = await genshin.record.dailyNote();
          logger.info({ genshinNote }, "Fetched genshin note");

          await Promise.all([
            notifyExpedition(webhookClient, genshinNote),
            notifyTransformer(webhookClient, genshinNote),
          ]);
        } catch (err) {
          await webhookClient.send(
            "【原神】リアルタイムノートの取得に失敗しました",
          );
          throw err;
          // エラーログはラップ関数側で出力する
        }
      }),
      start: true,
    });
  },
};

let expeditionNotified = false;

const notifyExpedition = async (
  webhookClient: WebhookClient,
  note: IGenshinDailyNote,
): Promise<void> => {
  const logger = getLogger();

  // 探索派遣の残り時間の最小値を取得 (sec)
  const remainedTime = note.expeditions.reduce((min, expedition) => {
    const time = parseInt(expedition.remained_time);
    return Math.min(min, time);
  }, Infinity);

  // 完了済みで通知を送信済みの場合、何もしない
  if (remainedTime === 0 && expeditionNotified) {
    logger.info("Skipping to notify genshin expedition: notified");
    return;
  }

  // 残り時間が1時間未満の場合、完了を待って通知を送信
  if (remainedTime < 1 * 60 * 60) {
    logger.info({ remainedTime }, "Waiting to notify genshin expedition");
    expeditionNotified = true;
    await setTimeout(remainedTime * 1000);
    const message = await webhookClient.send("【原神】探索派遣が完了しました");
    logger.info({ messageId: message.id }, "Notified genshin expedition");
    return;
  }

  // 残り時間が2時間未満の場合、完了時刻を通知
  if (remainedTime < 2 * 60 * 60) {
    const timestamp = Date.now() / 1000 + remainedTime;
    const message = await webhookClient.send(
      `【原神】探索派遣が <t:${timestamp.toFixed()}:t> に完了します`,
    );
    logger.info(
      { messageId: message.id, timestamp },
      "Notified genshin expedition ETC",
    );
    return;
  }

  logger.info(
    { remainedTime },
    "Skipping to notify genshin expedition: not ready",
  );
  expeditionNotified = false;
};

const notifyTransformer = async (
  webhookClient: WebhookClient,
  note: IGenshinDailyNote,
): Promise<void> => {
  const logger = getLogger();

  const recoveryTime = note.transformer.recovery_time;

  if (recoveryTime.Day > 0 || recoveryTime.Hour > 1 || recoveryTime.reached) {
    logger.info({ recoveryTime }, "Skipping to notify genshin transformer");
    return;
  }

  if (recoveryTime.Hour === 0) {
    logger.info({ recoveryTime }, "Waiting to notify genshin transformer");
    const delay = recoveryTime.Minute * 60 + recoveryTime.Second;
    await setTimeout(delay * 1000);
    const message = await webhookClient.send(
      "【原神】参量物質変化器が使用可能になりました",
    );
    logger.info({ messageId: message.id }, "Notified genshin transformer");
    return;
  }

  if (recoveryTime.Hour === 1) {
    const message = await webhookClient.send(
      `【原神】参量物質変化器が約1時間後に使用可能になります`,
    );
    logger.info({ messageId: message.id }, "Notified genshin transformer ETC");
    return;
  }
};
