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
      cronTime: "0 0 1 * * *", // 毎日1:00 (JST) に実行
      timeZone: "Asia/Tokyo",
      onTick: wrapCronJob("HoyoDaily", async () => {
        const logger = getLogger();

        try {
          // ログインボーナス取得
          const genshinClaim = await genshin.daily.claim();
          logger.info({ genshinClaim }, "Claimed genshin daily reward");
          const hsrClaim = await hsr.daily.claim();
          logger.info({ hsrClaim }, "Claimed hsr daily reward");

          // IDailyClaim.reward は正しく取得できない場合があるため、報酬情報は daily.reward() で取得する
          const day = getJSTDay(new Date());
          const genshinReward = await genshin.daily.reward(day);
          logger.info({ genshinReward }, "Fetched genshin reward info");
          const hsrReward = await hsr.daily.reward(day);
          logger.info({ hsrReward }, "Fetched hsr reward info");

          const embeds = [
            createEmbed("原神 ログインボーナス", genshinClaim, genshinReward),
            createEmbed("スタレ ログインボーナス", hsrClaim, hsrReward),
          ];

          const message = await webhookClient.send({ embeds });
          logger.info({ messageId: message.id }, "Send daily reward report");
        } catch (err) {
          await webhookClient.send("ログインボーナスの取得に失敗しました");
          throw err;
          // エラーログはラップ関数側で出力する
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
  const isSuccess = claim.status === "OK";
  const embedColor = isSuccess ? 0x4caf50 : 0xff9800;
  const statusEmoji = isSuccess ? "✅" : "⚠️";

  return new EmbedBuilder()
    .setTitle(`🎁 ${title}`)
    .setColor(embedColor)
    .setDescription(`${statusEmoji} ${claim.status}`)
    .setThumbnail(reward.award.icon)
    .addFields(
      { name: "報酬", value: reward.award.name, inline: true },
      { name: "個数", value: reward.award.cnt.toFixed(), inline: true },
    )
    .setTimestamp();
};

const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Tokyo",
  day: "2-digit",
});

const getJSTDay = (date: Date): number => {
  return Number(formatter.format(date));
};
