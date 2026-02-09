import { getLogger } from "@/lib/context";
import { prisma } from "@/lib/prisma";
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
  reaction: ClientEvents[Events.MessageReactionAdd][0],
  user: ClientEvents[Events.MessageReactionAdd][1],
): Promise<void> => {
  const logger = getLogger();

  // 対応するリアクションロール設定を取得
  const reactionRole = await findReactionRole(reaction);
  if (reactionRole == null) {
    logger.debug(
      { messageId: reaction.message.id, reaction: reaction.emoji.toString() },
      "Reaction role skip: unregistered",
    );
    return;
  }

  const { roleId, secret } = reactionRole;

  try {
    const member = await reaction.message.guild?.members.fetch(user.id);
    if (member == null) {
      logger.warn({ userId: user.id }, "Reaction role skip: member not found");
      return;
    }

    const metadata = { userId: member.id, roleId };

    // ロールを付与または解除する
    if (secret && member.roles.cache.has(roleId)) {
      // secretで既にロールを持っている場合、ロールを解除する
      await member.roles.remove(roleId);
      logger.info(metadata, "Reaction role: remove success (secret toggle)");
    } else {
      // それ以外ならロールを付与する
      await member.roles.add(roleId);
      logger.info(metadata, "Reaction role: add success");
    }

    // secretの場合、リアクションを削除する
    if (secret) {
      await reaction.users.remove(user.id);
      logger.info(metadata, "Reaction role: secret cleanup success");
    }
  } catch (err) {
    logger.error({ err, userId: user.id, roleId }, "Reaction role: add fail");
  }
};

/**
 * リアクションに反応してロールを解除する。
 */
export const removeRole = async (
  reaction: ClientEvents[Events.MessageReactionAdd][0],
  user: ClientEvents[Events.MessageReactionAdd][1],
): Promise<void> => {
  const logger = getLogger();

  // 対応するリアクションロール設定を取得
  const reactionRole = await findReactionRole(reaction);
  if (reactionRole == null) {
    logger.debug(
      { messageId: reaction.message.id, reaction: reaction.emoji.toString() },
      "Reaction role skip: unregistered",
    );
    return;
  }

  const { roleId, secret } = reactionRole;

  // secretの場合、ロール付与時のリアクション削除に反応しないようスキップする
  if (secret) {
    logger.debug(
      { userId: user.id, roleId },
      "Reaction role skip: secret toggle",
    );
    return;
  }

  try {
    const member = await reaction.message.guild?.members.fetch(user.id);
    if (member == null) {
      logger.warn({ userId: user.id }, "Reaction role skip: member not found");
      return;
    }

    // ロール解除
    await member.roles.remove(roleId);
    logger.info({ userId: member.id, roleId }, "Reaction role: remove success");
  } catch (err) {
    logger.error(
      { err, userId: user.id, roleId },
      "Reaction role: remove fail",
    );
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

  // リアクションロールがすでに存在していないかチェック
  if (
    (await prisma.reactionRole.findUnique({
      where: { roleId: role.id },
      select: { roleId: true },
    })) != null
  ) {
    logger.info(
      { roleId: role.id },
      "Reaction role config skip: duplicate roleId",
    );
    await interaction.reply({
      content: "The reaction role already exists.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  // 同じメッセージに同じ絵文字で登録しようとしていないかチェック
  if (
    (await prisma.reactionRole.findUnique({
      where: { messageId_emoji: { messageId, emoji: escapeEmoji(emoji) } },
      select: { roleId: true },
    })) != null
  ) {
    logger.info(
      { messageId, emoji },
      "Reaction role config skip: duplicate emoji",
    );
    await interaction.reply({
      content: "Duplicate emoji in the message.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  // 絵文字チェック
  if (isCustomEmoji(emoji)) {
    // カスタム絵文字が使用可能かチェック
    const customEmoji = interaction.client.emojis.cache.find(
      (e) => e.toString() === emoji,
    );
    if (customEmoji == null) {
      logger.info({ emoji }, "Reaction role config skip: emoji not found");
      await interaction.reply({
        content: "This emoji is not available.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
  } else {
    // 絵文字数チェック
    if (emojiLength(emoji) !== 1) {
      logger.info({ emoji }, "Reaction role config skip: emoji length > 1");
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
      throw new Error("Reaction role config: message fetch fail");
    }
  } catch (err) {
    logger.error(
      { err, messageId },
      "Reaction role config: message fetch fail",
    );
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
      throw new Error("Reaction role config fail: guild not found");
    }

    // リアクション付与
    await message.react(emoji);
    logger.info(
      { messageId, emoji },
      "Reaction role config: reaction add success",
    );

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

    await interaction.reply({
      content: `Added the reaction role: <@&${role.id}>`,
      flags: MessageFlags.Ephemeral,
    });

    logger.info({ roleId: role.id }, "Reaction role config: add success");
  } catch (err) {
    logger.error(
      { err, roleId: role.id, messageId, emoji },
      "Reaction role config: add fail",
    );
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

  // リアクションロール設定を取得
  const reactionRole = await prisma.reactionRole.findUnique({
    where: { roleId: role.id },
  });

  // 指定のリアクションロール設定が見つからなければ終了
  if (reactionRole == null) {
    logger.info("Reaction role config skip: unregistered");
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
      // リアクションロールが設定されているメッセージを取得
      const message = await channel.messages.fetch(reactionRole.messageId);

      // 該当メッセージから設定したリアクションを削除
      const emoji = unescapeEmoji(reactionRole.emoji);
      const reaction = message.reactions.cache.find(
        (reaction) => reaction.emoji.toString() === emoji,
      );
      await reaction?.remove();
      logger.info(
        { messageId: message.id, emoji },
        "Reaction role config: reaction remove success",
      );
    }

    // リアクションロール設定を削除
    await prisma.reactionRole.delete({
      where: { roleId: reactionRole.roleId },
    });

    await interaction.reply({
      content: `Removed the reaction role: <@&${role.id}>`,
      flags: MessageFlags.Ephemeral,
    });

    logger.info("Reaction role config: remove success");
  } catch (err) {
    logger.error({ err }, "Reaction role config: remove fail");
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

  if (interaction.guildId == null) {
    logger.info(
      { userId: interaction.user.id },
      "Reaction role config list skip: guild not found",
    );
    await interaction.reply({
      content:
        "Cannot retrieve reaction roles outside of a server. Please use this command in a server.",
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const reactionRoles = await prisma.reactionRole.findMany({
    where: { guildId: interaction.guildId },
  });

  const descriptions = reactionRoles.map(
    (reactionRole) =>
      `${unescapeEmoji(reactionRole.emoji)} - <@&${reactionRole.roleId}>`,
  );
  const description =
    descriptions.length > 0 ? descriptions.join("\n") : "No Reaction Roles";
  const embed = new EmbedBuilder()
    .setTitle("Reaction Roles")
    .setDescription(description);
  await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });

  logger.info(
    { userId: interaction.user.id, guildId: interaction.guildId },
    "Reaction role config list success",
  );
};

const findReactionRole = async (
  reaction: MessageReaction | PartialMessageReaction,
): Promise<ReactionRole | null> => {
  return await prisma.reactionRole.findUnique({
    where: {
      messageId_emoji: {
        messageId: reaction.message.id,
        emoji: escapeEmoji(reaction.emoji.toString()),
      },
    },
  });
};

const isCustomEmoji = (emoji: string): boolean => {
  const regex = /^<a?:.+:\d+>$/;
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
