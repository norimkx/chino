import { genshin } from "@/domain/hoyolab";
import { DiscordWebhook } from "@/types/chino";
import { CronJob } from "cron";
import { setTimeout } from "node:timers/promises";

export const webhook: DiscordWebhook = {
  execute: (webhookClient) => {
    CronJob.from({
      cronTime: "0 0 */1 * *", // 1 時間おきに実行
      onTick: async () => {
        try {
          const dailyNote = await genshin.record.dailyNote();
          console.log("Fetched Genshin daily note.");

          // 探索派遣の残り時間の最小値を取得 (sec)
          const expeditionRemainedTime = dailyNote.expeditions.reduce(
            (min, expedition) => {
              const remainedTime = parseInt(expedition.remained_time);
              return Math.min(min, remainedTime);
            },
            Infinity,
          );

          // 残り時間が 1 時間未満の場合、完了を待って通知を送信
          if (expeditionRemainedTime < 1 * 60 * 60) {
            await setTimeout(expeditionRemainedTime * 1000);
            await webhookClient.send("【原神】探索派遣が完了しました");
            return;
          }

          // 残り時間が 2 時間未満の場合、完了時刻を通知
          if (expeditionRemainedTime < 2 * 60 * 60) {
            const timestamp = Date.now() / 1000 + expeditionRemainedTime;
            await webhookClient.send(
              `【原神】探索派遣が <t:${timestamp.toFixed()}:t> に完了します`,
            );
            return;
          }
        } catch (error) {
          console.error(error);
          await webhookClient.send("リアルタイムノートの取得に失敗しました");
        }
      },
      start: true,
    });
  },
};
