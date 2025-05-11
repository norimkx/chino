import { hsr } from "@/domain/hoyolab";
import { DiscordWebhook } from "@/types/chino";
import { CronJob } from "cron";
import { setTimeout } from "node:timers/promises";

export const webhook: DiscordWebhook = {
  execute: (webhookClient) => {
    CronJob.from({
      cronTime: "0 0 */1 * *", // 1 時間おきに実行
      onTick: async () => {
        try {
          const hsrNote = await hsr.record.note();
          console.log("Fetched HSR note.");

          // 依頼の残り時間の最小値を取得 (sec)
          const expeditionRemainingTime = hsrNote.expeditions.reduce(
            (min, expedition) => {
              const remainedTime = expedition.remaining_time;
              return Math.min(min, remainedTime);
            },
            Infinity,
          );

          // 残り時間が 1 時間未満の場合、完了を待って通知を送信
          if (expeditionRemainingTime < 1 * 60 * 60) {
            await setTimeout(expeditionRemainingTime * 1000);
            await webhookClient.send("【スタレ】依頼が完了しました");
            return;
          }

          // 残り時間が 2 時間未満の場合、完了時刻を通知
          if (expeditionRemainingTime < 2 * 60 * 60) {
            const timestamp = Date.now() / 1000 + expeditionRemainingTime;
            await webhookClient.send(
              `【スタレ】依頼が <t:${timestamp.toFixed()}:t> に完了します`,
            );
            return;
          }
        } catch (error) {
          console.error(error);
          await webhookClient.send("リアルタイム便箋の取得に失敗しました");
        }
      },
      start: true,
    });
  },
};
