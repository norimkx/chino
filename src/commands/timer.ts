import { getLogger } from "@/lib/context";
import { SlashCommand } from "@/types/chino";
import { SlashCommandBuilder } from "discord.js";
import { setTimeout } from "node:timers/promises";

export const command: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName("timer")
    .setDescription("Set a timer")
    .addIntegerOption((option) =>
      option
        .setName("min")
        .setDescription("Minutes")
        .setRequired(true)
        .setMaxValue(59)
        .setMinValue(0),
    )
    .addIntegerOption((option) =>
      option
        .setName("sec")
        .setDescription("Seconds")
        .setMaxValue(59)
        .setMinValue(0),
    ),
  execute: async (interaction) => {
    const logger = getLogger();
    const userId = interaction.user.id;

    const min = interaction.options.getInteger("min", true);
    const sec = interaction.options.getInteger("sec") ?? 0;

    if (min === 0 && sec === 0) {
      logger.info({ userId, min, sec }, "Timer set skip: duration < 1s");
      await interaction.reply({
        content: "1秒以上の時間を指定してください",
        ephemeral: true,
      });
      return;
    }

    const durationText = `${min.toFixed()}:${sec.toFixed().padStart(2, "0")}`;
    const durationMs = (min * 60 + sec) * 1000;
    const endTimestamp = Math.round((Date.now() + durationMs) / 1000);

    await interaction.reply(
      `${durationText} のタイマーをセットしました。<t:${endTimestamp.toFixed()}:R> に終了`,
    );
    logger.info({ userId, durationText }, "Timer set start");

    // 最初のレスポンスから15分経過するとインタラクショントークンが失効するため、メッセージをフェッチしておく
    const message = await interaction.fetchReply();

    await setTimeout(durationMs);

    try {
      await message.edit(`${durationText} のタイマーが終了しました`);
      logger.info({ userId, durationText }, "Timer set success");

      if (interaction.channel && "send" in interaction.channel) {
        const followUp = await interaction.channel.send({
          content: "…時間です",
          tts: true,
        });
        logger.info({ userId }, "Timer notify success");

        await setTimeout(10 * 1000); // 10 seconds
        await followUp.delete().catch(() => null); // 削除失敗は無視

        await setTimeout(50 * 1000); // 50 seconds
        await message.delete().catch(() => null); // 削除失敗は無視
        logger.info({ userId }, "Timer cleanup success");
      }
    } catch (err) {
      logger.error({ err, userId }, "Timer post-processing fail");
    }
  },
};
