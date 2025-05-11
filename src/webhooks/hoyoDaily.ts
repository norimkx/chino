import { genshin, hsr } from "@/domain/hoyolab";
import { DiscordWebhook } from "@/types/chino";
import { CronJob } from "cron";
import { EmbedBuilder } from "discord.js";

export const webhook: DiscordWebhook = {
  execute: (webhookClient) => {
    CronJob.from({
      cronTime: "0 0 1 * * *", // 毎日 1:00 に実行
      timeZone: "Asia/Tokyo",
      onTick: async () => {
        try {
          const genshinClaim = await genshin.daily.claim();
          const hsrClaim = await hsr.daily.claim();

          const genshinEmbed = new EmbedBuilder()
            .setTitle("原神 ログインボーナス")
            .setDescription(genshinClaim.status)
            .addFields({ name: "日付", value: genshinClaim.info.today });
          if (genshinClaim.reward) {
            genshinEmbed.setThumbnail(genshinClaim.reward.award.icon);
            genshinEmbed.addFields(
              {
                name: "報酬",
                value: genshinClaim.reward.award.name,
                inline: true,
              },
              {
                name: "個数",
                value: genshinClaim.reward.award.cnt.toFixed(),
                inline: true,
              },
            );
          }

          const hsrEmbed = new EmbedBuilder()
            .setTitle("崩壊：スターレイル ログインボーナス")
            .setDescription(hsrClaim.status)
            .addFields({ name: "日付", value: hsrClaim.info.today });
          if (hsrClaim.reward) {
            hsrEmbed.setThumbnail(hsrClaim.reward.award.icon);
            hsrEmbed.addFields(
              {
                name: "報酬",
                value: hsrClaim.reward.award.name,
                inline: true,
              },
              {
                name: "個数",
                value: hsrClaim.reward.award.cnt.toFixed(),
                inline: true,
              },
            );
          }

          await webhookClient.send({ embeds: [genshinEmbed, hsrEmbed] });
        } catch (error) {
          console.error(error);
          await webhookClient.send("ログインボーナスの取得に失敗しました");
        }
      },
      start: true,
      runOnInit: true,
    });
  },
};
