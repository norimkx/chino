import {
  PermissionFlagsBits,
  SlashCommandBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { setTimeout } from "node:timers/promises";

export const command: Chino.SlashCommand = {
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
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  execute: async (interaction: ChatInputCommandInteraction) => {
    const min = interaction.options.getInteger("min", true);
    const sec = interaction.options.getInteger("sec") ?? 0;
    const padSec = String(sec).padStart(2, "0");
    const duration = (min * 60 + sec) * 1000;
    const endTimestamp = Math.round((Date.now() + duration) / 1000);
    await interaction.reply(
      `${min}:${padSec} のタイマーをセットしました。<t:${endTimestamp}:R>に終了`,
    );
    const message = await interaction.fetchReply();
    await setTimeout(duration);
    await message.edit(`${min}:${padSec} のタイマーが終了しました`);
    const followUp = await message.reply({
      content: "…時間です",
      tts: true,
    });
    await setTimeout(10000);
    await followUp.delete();
  },
};
