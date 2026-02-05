import { genshin, hsr } from "@/domain/hoyolab";
import { getLogger } from "@/lib/context";
import { wrapCronJob } from "@/lib/contextHelper";
import { DiscordWebhook } from "@/types/chino";
import { CronJob } from "cron";
import { EmbedBuilder } from "discord.js";

export const webhook: DiscordWebhook = {
  execute: (webhookClient) => {
    CronJob.from({
      cronTime: "0 0 1 * * *", // 毎日 1:00 (JST) に実行
      timeZone: "Asia/Tokyo",
      onTick: wrapCronJob("HoyoDaily", async () => {
        try {
          const logger = getLogger();

          logger.info("Claiming daily login bonuses for Genshin and HSR.");
          const genshinClaim = await genshin.daily.claim();
          logger.info({ genshinClaim }, "Genshin daily login bonus claimed.");
          const hsrClaim = await hsr.daily.claim();
          logger.info({ hsrClaim }, "HSR daily login bonus claimed.");

          // IDailyClaim.reward は正しく取得できない場合があるため、報酬情報は daily.reward() で取得する
          const day = getJSTDay(new Date());
          const genshinReward = await genshin.daily.reward(day);
          logger.info({ genshinReward }, "Fetched Genshin daily reward info.");
          const hsrReward = await hsr.daily.reward(day);
          logger.info({ hsrReward }, "Fetched HSR daily reward info.");

          const genshinEmbed = new EmbedBuilder()
            .setTitle("原神　ログインボーナス")
            .setDescription(genshinClaim.status)
            .setThumbnail(genshinReward.award.icon)
            .addFields(
              {
                name: "日付",
                value: genshinClaim.info.today,
              },
              {
                name: "報酬",
                value: genshinReward.award.name,
                inline: true,
              },
              {
                name: "個数",
                value: genshinReward.award.cnt.toFixed(),
                inline: true,
              },
            );

          const hsrEmbed = new EmbedBuilder()
            .setTitle("スタレ　ログインボーナス")
            .setDescription(hsrClaim.status)
            .setThumbnail(hsrReward.award.icon)
            .addFields(
              {
                name: "日付",
                value: hsrClaim.info.today,
              },
              {
                name: "報酬",
                value: hsrReward.award.name,
                inline: true,
              },
              {
                name: "個数",
                value: hsrReward.award.cnt.toFixed(),
                inline: true,
              },
            );

          await webhookClient.send({ embeds: [genshinEmbed, hsrEmbed] });
          logger.info("Daily login bonuses claimed and reported successfully.");
        } catch (err) {
          await webhookClient.send("ログインボーナスの取得に失敗しました");
          throw err;
        }
      }),
      start: true,
    });
  },
};

const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Tokyo",
  day: "2-digit",
});

const getJSTDay = (date: Date): number => {
  return Number(formatter.format(date));
};
