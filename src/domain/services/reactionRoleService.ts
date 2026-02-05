import {
  fetchReactionRoles,
  loadReactionRoles,
} from "@/domain/models/reactionRoleModel";
import { prisma } from "@/domain/prisma";
import { getLogger } from "@/lib/context";
import { ReactionRole } from "@prisma/client";
import {
  ChatInputCommandInteraction,
  ClientEvents,
  EmbedBuilder,
  Events,
  Message,
  MessageFlags,
  MessageReaction,
  PartialMessageReaction,
} from "discord.js";

/**
 * リアクションに反応してロールを付与する。
 * リアクションロールがsecretの場合、ロールを付与または解除する。
 */
export const addRole = async (
  ...args: ClientEvents[Events.MessageReactionAdd]
): Promise<void> => {
  const logger = getLogger();

  const reaction = args[0];
  const user = args[1];

  if (user.bot) return;

  if (reaction.partial) {
    try {
      await reaction.fetch();
    } catch (err) {
      logger.error({ err }, "Something went wrong when fetching the reaction.");
      return;
    }
  }

  // 対応するリアクションロール設定を取得
  const reactionRole = await findReactionRole(reaction);
  if (reactionRole == null) {
    logger.debug(
      { messageId: reaction.message.id, reaction: reaction.emoji.toString() },
      "Reaction role not found.",
    );
    return;
  }

  const { roleId, secret } = reactionRole;

  try {
    const guild = reaction.message.guild;
    const member = await guild?.members.fetch(user.id);
    if (member == null) {
      logger.debug({ user }, "Member not found in guild.");
      return;
    }

    // ロールを付与または解除する
    if (secret && member.roles.cache.has(roleId)) {
      // secretで既にロールを持っている場合、ロールを解除する
      await member.roles.remove(roleId);
      logger.info({ member, roleId }, "Removed role.");
    } else {
      // それ以外ならロールを付与する
      await member.roles.add(roleId);
      logger.info({ member, roleId }, "Added role.");
    }

    // secretの場合、リアクションを削除する
    if (secret) {
      await reaction.users.remove(user.id);
      logger.info({ member }, "Removed reaction for secret role.");
    }
  } catch (err) {
    logger.error({ err }, "Error occurred while adding/removing role.");
  }
};

/**
 * リアクションに反応してロールを解除する。
 */
export const removeRole = async (
  ...args: ClientEvents[Events.MessageReactionAdd]
): Promise<void> => {
  const logger = getLogger();

  const reaction = args[0];
  const user = args[1];

  if (user.bot) return;

  if (reaction.partial) {
    try {
      await reaction.fetch();
    } catch (err) {
      logger.error({ err }, "Something went wrong when fetching the reaction.");
      return;
    }
  }

  // 対応するリアクションロール設定を取得
  const reactionRole = await findReactionRole(reaction);
  if (reactionRole == null) {
    logger.debug(
      { messageId: reaction.message.id, reaction: reaction.emoji.toString() },
      "Reaction role not found.",
    );
    return;
  }

  const { roleId, secret } = reactionRole;

  if (secret) {
    logger.debug("Secret reaction role, skipping role removal.");
    return;
  }

  try {
    const guild = reaction.message.guild;
    const member = await guild?.members.fetch(user.id);
    if (member == null) {
      logger.debug({ user }, "Member not found in guild.");
      return;
    }

    // ロール解除
    await member.roles.remove(roleId);
    logger.info({ member, roleId }, "Removed role.");
  } catch (err) {
    logger.error({ err }, "Error occurred while removing role.");
  }
};

/**
 * リアクションロールを設定する。
 */
export const addReactionRole = async (
  interaction: ChatInputCommandInteraction,
): Promise<void> => {
  const logger = getLogger();

  const messageId = interaction.options.getString("message_id", true);
  const emoji = interaction.options.getString("emoji", true);
  const role = interaction.options.getRole("role", true);
  const secret = interaction.options.getBoolean("secret") ?? false;

  logger.info(
    { messageId, emoji, roleId: role.id, secret },
    "Requested to add a reaction role.",
  );

  // リアクションロール設定を取得
  const reactionRoles = await loadReactionRoles();

  // リアクションロールがすでに存在していないかチェック
  {
    const reactionRole = reactionRoles.find((r) => r.roleId === role.id);
    if (reactionRole != null) {
      logger.info("Reaction role already exists, aborting addition.");
      await interaction.reply({
        content: "The reaction role already exists.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
  }

  // 同じメッセージに同じ絵文字で登録しようとしていないかチェック
  {
    const reactionRole = reactionRoles.find(
      (r) => r.messageId === messageId && r.emoji === escapeEmoji(emoji),
    );
    if (reactionRole != null) {
      logger.info("Duplicate emoji in the message, aborting addition.");
      await interaction.reply({
        content: "Duplicate emoji in the message.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
  }

  // 絵文字チェック
  if (isCustomEmoji(emoji)) {
    // カスタム絵文字が使用可能かチェック
    const customEmoji = interaction.client.emojis.cache.find(
      (e) => e.toString() === emoji,
    );
    if (customEmoji == null) {
      logger.info("Custom emoji not found, aborting addition.");
      await interaction.reply({
        content: "This emoji is not available.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
  } else {
    // 絵文字数チェック
    if (emojiLength(emoji) !== 1) {
      logger.info("Multiple emojis detected, aborting addition.");
      await interaction.reply({
        content: "Please enter only one emoji.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
  }

  // リアクション付与用にメッセージを取得
  let message: Message | undefined;
  try {
    message = await interaction.channel?.messages.fetch(messageId);
    if (message == null) {
      throw new Error("Message not found.");
    }
  } catch (err) {
    logger.error({ err }, "Failed to fetch the message for reaction role.");
    await interaction.reply({
      content: "Failed to fetch the message.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  // リアクションロール追加
  try {
    const guildId = interaction.guildId;
    if (guildId == null) {
      throw new Error("interaction.guildId is null.");
    }

    // リアクション付与
    await message.react(emoji);
    logger.info("Added reaction to the message.");

    // リアクションロール設定をDBに保存
    await prisma.reactionRole.create({
      data: {
        roleId: role.id,
        guildId,
        channelId: interaction.channelId,
        messageId,
        emoji: escapeEmoji(emoji),
        secret,
      },
    });
    logger.info("Saved reaction role to the database.");

    await interaction.reply({
      content: `Added the reaction role: <@&${role.id}>`,
      flags: MessageFlags.Ephemeral,
    });

    // リアクションロールオブジェクトを更新
    await fetchReactionRoles();

    logger.info("Successfully added the reaction role.");
  } catch (err) {
    logger.error({ err }, "Failed to add the reaction role.");
    await interaction.reply({
      content: "Failed to add the reaction role.",
      flags: MessageFlags.Ephemeral,
    });
  }
};

/**
 * リアクションロール設定を削除する。
 */
export const removeReactionRole = async (
  interaction: ChatInputCommandInteraction,
): Promise<void> => {
  const logger = getLogger();

  const role = interaction.options.getRole("role", true);

  logger.info({ roleId: role.id }, "Requested to remove a reaction role.");

  // リアクションロール設定を取得
  const reactionRoles = await loadReactionRoles();
  const reactionRole = reactionRoles.find((r) => r.roleId === role.id);

  // 指定のリアクションロール設定が見つからなければ終了
  if (reactionRole == null) {
    logger.info("Reaction role not found, aborting removal.");
    await interaction.reply({
      content: "The reaction role does not exist.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  try {
    const channel = await interaction.client.channels.fetch(
      reactionRole.channelId,
    );
    if (channel?.isTextBased()) {
      try {
        // リアクションロールが設定されているメッセージを取得
        const message = await channel.messages.fetch(reactionRole.messageId);

        // 該当メッセージから設定したリアクションを削除
        const emoji = unescapeEmoji(reactionRole.emoji);
        const reaction = message.reactions.cache.find(
          (reaction) => reaction.emoji.toString() === emoji,
        );
        await reaction?.remove();
        logger.info(
          { messageId: message.id, reaction: emoji },
          "Removed reaction from the message.",
        );
      } catch (err) {
        logger.error(
          { err },
          "Failed to fetch the message or remove the reaction.",
        );
      }
    }

    // リアクションロール設定を削除
    await prisma.reactionRole.delete({
      where: {
        roleId: reactionRole.roleId,
      },
    });
    logger.info("Deleted reaction role from the database.");

    await interaction.reply({
      content: `Removed the reaction role: <@&${role.id}>`,
      flags: MessageFlags.Ephemeral,
    });

    // リアクションロールオブジェクトを更新
    await fetchReactionRoles();

    logger.info("Successfully removed the reaction role.");
  } catch (err) {
    logger.error({ err }, "Failed to remove the reaction role.");
    await interaction.reply({
      content: "An unexpected error occurred.",
      flags: MessageFlags.Ephemeral,
    });
  }
};

/**
 * リアクションロール設定一覧を表示する。
 */
export const listReactionRole = async (
  interaction: ChatInputCommandInteraction,
): Promise<void> => {
  const logger = getLogger();

  logger.info("Requested to list reaction roles.");

  const reactionRoles = await fetchReactionRoles();
  const descriptions = reactionRoles
    .filter((reactionRole) => reactionRole.guildId === interaction.guildId)
    .map(
      (reactionRole) =>
        `${unescapeEmoji(reactionRole.emoji)} - <@&${reactionRole.roleId}>`,
    );
  const description =
    descriptions.length > 0 ? descriptions.join("\n") : "No Reaction Roles";
  const embed = new EmbedBuilder()
    .setTitle("Reaction Roles")
    .setDescription(description);
  await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });

  logger.info("Successfully listed reaction roles.");
};

const findReactionRole = async (
  reaction: MessageReaction | PartialMessageReaction,
): Promise<ReactionRole | undefined> => {
  const reactionRoles = await loadReactionRoles();
  return reactionRoles.find((r) => {
    const emoji = unescapeEmoji(r.emoji);
    return (
      r.messageId === reaction.message.id && emoji === reaction.emoji.toString()
    );
  });
};

const isCustomEmoji = (emoji: string): boolean => {
  const regex = /^<a?:\w+:\d+>$/;
  return regex.test(emoji);
};

const emojiLength = (emoji: string): number => {
  const segmenter = new Intl.Segmenter();
  const segments = segmenter.segment(emoji);
  return [...segments].length;
};

const escapeEmoji = (emoji: string): string => {
  return emoji.startsWith("<") ? emoji : escapeUnicode(emoji);
};

const unescapeEmoji = (emoji: string): string => {
  return emoji.startsWith("\\u") ? unescapeUnicode(emoji) : emoji;
};

const escapeUnicode = (str: string): string => {
  return str
    .split("")
    .map((char) => {
      const codePoint = char.codePointAt(0);
      if (codePoint !== undefined && codePoint > 0xffff) {
        return `\\u{${codePoint.toString(16)}}`;
      } else {
        return `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`;
      }
    })
    .join("");
};

const unescapeUnicode = (str: string): string => {
  return str
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, codePoint: string) => {
      return String.fromCodePoint(parseInt(codePoint, 16));
    })
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, codePoint: string) => {
      return String.fromCharCode(parseInt(codePoint, 16));
    });
};
