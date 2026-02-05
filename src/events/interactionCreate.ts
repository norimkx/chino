import { getLogger } from "@/lib/context";
import { DiscordEvent } from "@/types/chino";
import { Collection, Events, MessageFlags } from "discord.js";

export const event: DiscordEvent<Events.InteractionCreate> = {
  name: Events.InteractionCreate,
  once: false,
  execute: async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    const logger = getLogger();

    // 呼び出されたコマンドを取得
    const command = interaction.client.commands.get(interaction.commandName);
    if (command == null) {
      logger.warn(
        { commandName: interaction.commandName },
        "Unknown command invoked.",
      );
      return;
    }

    // クールダウン情報を取得
    const { cooldowns } = interaction.client;
    if (!cooldowns.has(command.data.name)) {
      cooldowns.set(command.data.name, new Collection());
    }

    const now = Date.now();
    const defaultCooldown = 3;
    const cooldownAmount = (command.cooldown ?? defaultCooldown) * 1000;
    const timestamps = cooldowns.get(command.data.name);

    // クールダウン中の場合はコマンドを実行しない
    if (timestamps?.has(interaction.user.id) ?? false) {
      const timestamp = timestamps?.get(interaction.user.id);
      if (timestamp != null) {
        const expirationTime = timestamp + cooldownAmount;
        if (now < expirationTime) {
          logger.info(
            { userId: interaction.user.id, commandName: command.data.name },
            "User is on cooldown for this command.",
          );
          const expiredTimestamp = Math.round(expirationTime / 1000);
          await interaction.reply({
            content: `Please wait, you are on a cooldown for \`${command.data.name}\`. You can use it again <t:${expiredTimestamp.toFixed()}:R>.`,
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
      }
    }

    // コマンド使用時刻を記録し、クールダウン経過後に情報を削除する
    timestamps?.set(interaction.user.id, now);
    setTimeout(() => timestamps?.delete(interaction.user.id), cooldownAmount);

    // コマンド実行
    try {
      logger.info(
        { userId: interaction.user.id, commandName: command.data.name },
        "Executing command.",
      );
      await command.execute(interaction);
      logger.info(
        { userId: interaction.user.id, commandName: command.data.name },
        "Command executed successfully.",
      );
    } catch (err) {
      logger.error(
        { userId: interaction.user.id, commandName: command.data.name, err },
        "Error executing command.",
      );
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({
          content: "There was an error while executing this command.",
          flags: MessageFlags.Ephemeral,
        });
      } else {
        await interaction.reply({
          content: "There was an error while executing this command.",
          flags: MessageFlags.Ephemeral,
        });
      }
    }
  },
};
