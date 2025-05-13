import { hsr } from "@/domain/hoyolab";
import { DiscordWebhook } from "@/types/chino";
import { CronJob } from "cron";
import { WebhookClient } from "discord.js";
import { IHSRNote } from "node-hoyolab";
import { setTimeout } from "node:timers/promises";

export const webhook: DiscordWebhook = {
  execute: (webhookClient) => {
    CronJob.from({
      cronTime: "0 0 */1 * * *", // 1 時間おきに実行
      onTick: async () => {
        try {
          const hsrNote = await hsr.record.note();
          console.log("Fetched HSR note.");

          // 依頼の通知
          void notifyExpedition(webhookClient, hsrNote);
        } catch (error) {
          console.error(error);
          await webhookClient.send("リアルタイム便箋の取得に失敗しました");
        }
      },
      start: true,
    });
  },
};

let expeditionNotified = false;

const notifyExpedition = async (
  webhookClient: WebhookClient,
  hsrNote: IHSRNote,
): Promise<void> => {
  // 依頼の残り時間の最小値を取得 (sec)
  const remainingTime = hsrNote.expeditions.reduce((min, expedition) => {
    const time = expedition.remaining_time;
    return Math.min(min, time);
  }, Infinity);

  // 完了済みで通知を送信済みの場合、何もしない
  if (remainingTime === 0 && expeditionNotified) return;

  // 残り時間が 1 時間未満の場合、完了を待って通知を送信
  if (remainingTime < 1 * 60 * 60) {
    expeditionNotified = true;
    await setTimeout(remainingTime * 1000);
    await webhookClient.send("【スタレ】依頼が完了しました");
    return;
  }

  // 残り時間が 2 時間未満の場合、完了時刻を通知
  if (remainingTime < 2 * 60 * 60) {
    const timestamp = Date.now() / 1000 + remainingTime;
    await webhookClient.send(
      `【スタレ】依頼が <t:${timestamp.toFixed()}:t> に完了します`,
    );
  }
  expeditionNotified = false;
};
