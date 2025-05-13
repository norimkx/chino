import { genshin } from "@/domain/hoyolab";
import { DiscordWebhook } from "@/types/chino";
import { CronJob } from "cron";
import { WebhookClient } from "discord.js";
import { IGenshinDailyNote } from "node-hoyolab";
import { setTimeout } from "node:timers/promises";

export const webhook: DiscordWebhook = {
  execute: (webhookClient) => {
    CronJob.from({
      cronTime: "0 0 */1 * * *", // 1 時間おきに実行
      onTick: async () => {
        try {
          const dailyNote = await genshin.record.dailyNote();
          console.log("Fetched Genshin daily note.");

          // 探索派遣の通知
          void notifyExpedition(webhookClient, dailyNote);

          // 参量物質変化器の通知
          void notifyTransformer(webhookClient, dailyNote);
        } catch (error) {
          console.error(error);
          await webhookClient.send("リアルタイムノートの取得に失敗しました");
        }
      },
      start: true,
    });
  },
};

let expeditionNotified = false;

const notifyExpedition = async (
  webhookClient: WebhookClient,
  dailyNote: IGenshinDailyNote,
): Promise<void> => {
  // 探索派遣の残り時間の最小値を取得 (sec)
  const remainedTime = dailyNote.expeditions.reduce((min, expedition) => {
    const time = parseInt(expedition.remained_time);
    return Math.min(min, time);
  }, Infinity);

  // 完了済みで通知を送信済みの場合、何もしない
  if (remainedTime === 0 && expeditionNotified) return;

  // 残り時間が 1 時間未満の場合、完了を待って通知を送信
  if (remainedTime < 1 * 60 * 60) {
    expeditionNotified = true;
    await setTimeout(remainedTime * 1000);
    await webhookClient.send("【原神】探索派遣が完了しました");
    return;
  }

  // 残り時間が 2 時間未満の場合、完了時刻を通知
  if (remainedTime < 2 * 60 * 60) {
    const timestamp = Date.now() / 1000 + remainedTime;
    await webhookClient.send(
      `【原神】探索派遣が <t:${timestamp.toFixed()}:t> に完了します`,
    );
  }
  expeditionNotified = false;
};

const notifyTransformer = async (
  webhookClient: WebhookClient,
  dailyNote: IGenshinDailyNote,
): Promise<void> => {
  const recoveryTime = dailyNote.transformer.recovery_time;

  if (recoveryTime.Day > 0 || recoveryTime.Hour > 1) return;

  // TODO: 確認したら消す
  console.log("transformer.recovery_time", recoveryTime);

  if (recoveryTime.Hour === 0) {
    const delay = recoveryTime.Minute * 60 + recoveryTime.Second;
    await setTimeout(delay * 1000);
    await webhookClient.send("【原神】参量物質変化器が使用可能になりました");
    return;
  }

  if (recoveryTime.Hour === 1) {
    const timestamp =
      Date.now() / 1000 +
      recoveryTime.Hour * 60 * 60 +
      recoveryTime.Minute * 60 +
      recoveryTime.Second;
    await webhookClient.send(
      `【原神】参量物質変化器が <t:${timestamp.toFixed()}:t> に使用可能になります`,
    );
    return;
  }
};
