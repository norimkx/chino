import { getLogger } from "@/lib/context";
import { wrapCronJob } from "@/lib/contextHelper";
import { genshin, hsr } from "@/lib/hoyolab";
import { DiscordWebhook } from "@/types/chino";
import { CronJob } from "cron";
import { EmbedBuilder } from "discord.js";
import { IDailyClaim, IDailyReward } from "node-hoyolab";

export const webhook: DiscordWebhook = {
  execute: (webhookClient) => {
    CronJob.from({
      cronTime: "0 0 1 * * *", // 毎日 1:00 (JST) に実行
      timeZone: "Asia/Tokyo",
      onTick: wrapCronJob("HoyoDaily", async () => {
        const logger = getLogger();

        try {
          // ログインボーナス取得
          const genshinClaim = await genshin.daily.claim();
          logger.info({ genshinClaim }, "Genshin claim success");
          const hsrClaim = await hsr.daily.claim();
          logger.info({ hsrClaim }, "HSR claim success");

          // IDailyClaim.reward は正しく取得できない場合があるため、報酬情報は daily.reward() で取得する
          const day = getJSTDay(new Date());
          const genshinReward = await genshin.daily.reward(day);
          logger.info({ genshinReward }, "Genshin reward fetch success");
          const hsrReward = await hsr.daily.reward(day);
          logger.info({ hsrReward }, "HSR reward fetch success");

          const embeds = [
            createEmbed("原神　ログインボーナス", genshinClaim, genshinReward),
            createEmbed("スタレ　ログインボーナス", hsrClaim, hsrReward),
          ];

          await webhookClient.send({ embeds });
        } catch (err) {
          await webhookClient.send("ログインボーナスの取得に失敗しました");
          throw err;
        }
      }),
      start: true,
    });
  },
};

const createEmbed = (
  title: string,
  claim: IDailyClaim,
  reward: IDailyReward,
) => {
  return new EmbedBuilder()
    .setTitle(title)
    .setDescription(claim.status)
    .setThumbnail(reward.award.icon)
    .addFields(
      { name: "日付", value: claim.info.today },
      { name: "報酬", value: reward.award.name, inline: true },
      { name: "個数", value: reward.award.cnt.toFixed(), inline: true },
    );
};

const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Tokyo",
  day: "2-digit",
});

const getJSTDay = (date: Date): number => {
  return Number(formatter.format(date));
};
