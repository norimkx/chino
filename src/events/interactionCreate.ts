import { getLogger } from "@/lib/context";
import { DiscordEvent } from "@/types/chino";
import {
  Collection,
  Events,
  InteractionReplyOptions,
  MessageFlags,
} from "discord.js";

export const event: DiscordEvent<Events.InteractionCreate> = {
  name: Events.InteractionCreate,
  once: false,
  execute: async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    const logger = getLogger();
    const { client, user, commandName } = interaction;

    // 呼び出されたコマンドを取得
    const command = client.commands.get(commandName);
    if (command == null) {
      logger.warn({ commandName }, "Command not found");
      return;
    }

    // クールダウン情報を取得
    const { cooldowns } = client;
    if (!cooldowns.has(command.data.name)) {
      cooldowns.set(command.data.name, new Collection());
    }

    const now = Date.now();
    const cooldownAmount = (command.cooldown ?? 3) * 1000;
    const timestamps = cooldowns.get(command.data.name);

    // クールダウン中の場合はコマンドを実行しない
    if (timestamps?.has(user.id)) {
      const expirationTime = (timestamps.get(user.id) ?? 0) + cooldownAmount;
      if (now < expirationTime) {
        logger.info(
          { userId: user.id, commandName: command.data.name },
          "Command skip: cooldown",
        );
        const expiredTimestamp = Math.round(expirationTime / 1000);
        await interaction.reply({
          content: `Please wait, you are on a cooldown for \`${command.data.name}\`. You can use it again <t:${expiredTimestamp.toFixed()}:R>.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }
    }

    // コマンド使用時刻を記録し、クールダウン経過後に情報を削除する
    timestamps?.set(user.id, now);
    setTimeout(() => timestamps?.delete(user.id), cooldownAmount);

    // コマンド実行
    try {
      logger.info(
        { userId: user.id, commandName: command.data.name },
        "Command execute start",
      );
      await command.execute(interaction);
      logger.info(
        { userId: user.id, commandName: command.data.name },
        "Command execute success",
      );
    } catch (err) {
      logger.error(
        { err, userId: user.id, commandName: command.data.name },
        "Command execute fail",
      );
      const errorResponse: InteractionReplyOptions = {
        content: "There was an error while executing this command.",
        flags: MessageFlags.Ephemeral,
      };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(errorResponse);
      } else {
        await interaction.reply(errorResponse);
      }
    }
  },
};
