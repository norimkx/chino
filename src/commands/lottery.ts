import { getLogger } from "@/lib/context";
import { ContextMenuCommand } from "@/types/chino";
import { ApplicationCommandType, ContextMenuCommandBuilder } from "discord.js";

export const command: ContextMenuCommand = {
  data: new ContextMenuCommandBuilder()
    .setName("リアクションから抽選")
    .setType(ApplicationCommandType.Message),
  execute: async (interaction) => {
    if (!interaction.isMessageContextMenuCommand()) return;

    const logger = getLogger();
    const targetMessage = interaction.targetMessage;

    await interaction.deferReply();

    try {
      // 全てのリアクションからユニークなユーザーIDを収集するセット
      const userIds = new Set<string>();

      // メッセージ内の全リアクションをループ
      for (const reaction of targetMessage.reactions.cache.values()) {
        let lastUserId: string | undefined = undefined;
        let hasMore = true; // ループ継続フラグ

        // 100人以上のリアクションがある場合を考慮してフェッチ
        while (hasMore) {
          const users = await reaction.users.fetch({
            limit: 100,
            after: lastUserId,
          });

          // フェッチするユーザーがいなくなったらループ終了
          if (users.size === 0) {
            hasMore = false;
            continue;
          }

          for (const [id, user] of users) {
            if (!user.bot) {
              userIds.add(id);
            }
            lastUserId = id;
          }

          // 100件未満なら次のフェッチは不要なのでループ終了
          if (users.size < 100) {
            hasMore = false;
          }
        }
      }

      const participants = Array.from(userIds);

      if (participants.length === 0) {
        await interaction.editReply(
          "リアクションしているユーザー (Bot以外) が見つかりませんでした",
        );
        logger.info(
          { messageId: targetMessage.id },
          "Skipping lottery: participants not found",
        );
        return;
      }

      // 抽選ロジック
      const winnerId =
        participants[Math.floor(Math.random() * participants.length)];
      const winner = await interaction.client.users.fetch(winnerId);

      await interaction.editReply({
        content: `🎉 抽選の結果、**${winner.toString()}** さんが当選しました！ (総参加者: ${participants.length.toFixed()}名)`,
      });

      logger.info(
        { messageId: targetMessage.id, participants, winnerId },
        "Held a lottery",
      );
    } catch (err) {
      logger.error({ err }, "Failed to hold a lottery");
      await interaction.editReply(
        "エラーが発生したため、抽選を完了できませんでした",
      );
    }
  },
};
