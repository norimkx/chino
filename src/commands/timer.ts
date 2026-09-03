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
        .setDescription("Minutes (0-59)")
        .setRequired(true)
        .setMaxValue(59)
        .setMinValue(0),
    )
    .addIntegerOption((option) =>
      option
        .setName("sec")
        .setDescription("Seconds (0-59)")
        .setMaxValue(59)
        .setMinValue(0),
    ),
  execute: async (interaction) => {
    const logger = getLogger();

    const userId = interaction.user.id;
    const min = interaction.options.getInteger("min", true);
    const sec = interaction.options.getInteger("sec") ?? 0;

    const durationSec = min * 60 + sec;
    const context = { userId, duration: durationSec };

    if (durationSec === 0) {
      logger.info(context, "Skipping to set timer: zero sec");
      await interaction.reply({
        content: "1秒以上の時間を指定してください",
        ephemeral: true,
      });
      return;
    }

    const durationText = `${min.toFixed()}:${sec.toFixed().padStart(2, "0")}`;
    const durationMs = durationSec * 1000;
    const endTimestamp = Math.round((Date.now() + durationMs) / 1000);

    const { id: messageId } = await interaction.reply(
      `${durationText} のタイマーをセットしました。<t:${endTimestamp.toFixed()}:R> に終了`,
    );
    logger.info({ ...context, messageId }, "Set timer");

    // 最初のレスポンスから15分経過するとインタラクショントークンが失効するため、メッセージをフェッチしておく
    const message = await interaction.fetchReply();
    await setTimeout(durationMs);

    try {
      await message.edit(`${durationText} のタイマーが終了しました`);
      logger.info({ ...context, messageId }, "Timer ended");

      if (interaction.channel && "send" in interaction.channel) {
        const followUp = await interaction.channel.send({
          content: "…時間です",
          tts: true,
        });
        logger.debug(
          { ...context, messageId: followUp.id },
          "Notified that timer ended",
        );

        await setTimeout(10 * 1000); // 10 seconds
        await followUp
          .delete()
          .then(() => {
            logger.debug(
              { ...context, messageId: followUp.id },
              "Deleted follow up message",
            );
          })
          .catch((err: unknown) => {
            logger.warn(
              { err, ...context, messageId: followUp.id },
              "Failed to delete follow up message",
            );
          });

        await setTimeout(50 * 1000); // 50 seconds
        await message
          .delete()
          .then(() => {
            logger.debug({ ...context, messageId }, "Deleted timer message");
          })
          .catch((err: unknown) => {
            logger.warn(
              { err, ...context, messageId },
              "Failed to delete timer message",
            );
          });
      }
    } catch (err) {
      logger.error({ err, ...context }, "Failed timer post-processing");
    }
  },
};
