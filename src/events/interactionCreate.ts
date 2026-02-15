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
    const logger = getLogger();

    if (
      !interaction.isChatInputCommand() &&
      !interaction.isMessageContextMenuCommand()
    ) {
      logger.debug(
        { interactionType: interaction.type },
        "Skipping to execute command: unsupported interaction type",
      );
      return;
    }

    const { client, user, commandName } = interaction;
    const context = { userId: user.id, command: commandName };

    // 呼び出されたコマンドを取得
    const command = client.commands.get(commandName);
    if (command == null) {
      logger.warn(context, "Command not found");
      return;
    }

    // クールダウン情報を取得
    const { cooldowns } = client;
    if (!cooldowns.has(commandName)) {
      cooldowns.set(commandName, new Collection());
    }

    const now = Date.now();
    const cooldownAmount = (command.cooldown ?? 3) * 1000;
    const timestamps = cooldowns.get(commandName);

    // クールダウン中の場合はコマンドを実行しない
    if (timestamps?.has(user.id)) {
      const expirationTime = (timestamps.get(user.id) ?? 0) + cooldownAmount;
      if (now < expirationTime) {
        logger.info(context, "Skipping to execute command: cooldown");
        const expiredTimestamp = Math.round(expirationTime / 1000);
        await interaction.reply({
          content: `Please wait, you are on a cooldown for \`/${commandName}\`. You can use it again <t:${expiredTimestamp.toFixed()}:R>.`,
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
      logger.info(context, "Executing command");
      await (command.execute as (i: typeof interaction) => Promise<void>)(
        interaction,
      );
      logger.info(context, "Executed command");
    } catch (err) {
      logger.error({ err, ...context }, "Failed to execute command");
      const errorResponse: InteractionReplyOptions = {
        content: `An error occurred while executing \`/${commandName}\`.`,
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
