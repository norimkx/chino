import { genshin, hsr } from "@/domain/hoyolab";
import { DiscordWebhook } from "@/types/chino";
import { CronJob } from "cron";
import { EmbedBuilder } from "discord.js";

export const webhook: DiscordWebhook = {
  execute: (webhookClient) => {
    CronJob.from({
      cronTime: "0 0 1 * * *", // 毎日 1:00 (JST) に実行
      timeZone: "Asia/Tokyo",
      onTick: async () => {
        try {
          const genshinClaim = await genshin.daily.claim();
          const hsrClaim = await hsr.daily.claim();

          // IDailyClaim.reward は正しく取得できない場合があるため、報酬情報は daily.reward() で取得する
          const day = getJSTDay(new Date());
          const genshinReward = await genshin.daily.reward(day);
          const hsrReward = await hsr.daily.reward(day);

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
        } catch (error) {
          console.error(error);
          await webhookClient.send("ログインボーナスの取得に失敗しました");
        }
      },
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
