import { prisma } from "@/domain/prisma";
import { getLogger } from "@/lib/context";
import { ClientEvents, Events, MessageFlags } from "discord.js";

/**
 * X（旧Twitter）のリンクが含まれるメッセージに反応して、FxTwitterのリンクを送信する。
 */
export const convertXMessage = async (
  ...args: ClientEvents[Events.MessageCreate]
): Promise<void> => {
  const logger = getLogger();

  const message = args[0];

  // 「twitter.com」「x.com」を「fxtwitter.com」に変換し、クエリパラメータを削除
  const regexp = /(https:\/\/)(twitter|x)(.com\/[\w]+\/status\/\d+)(\?\S*)?/g;
  const matches = message.content.matchAll(regexp);
  const urls: string[] = [];
  for (const match of matches) {
    urls.push(`${match[1]}fxtwitter${match[3]}`);
  }

  // XのURLが含まれていなければ終了
  if (urls.length === 0) {
    logger.debug("X URL not found in the message.");
    return;
  }

  try {
    // 元メッセージの埋め込みを抑制
    await message.edit({ flags: MessageFlags.SuppressEmbeds });

    // URLを5個ずつに分割
    const splitUrls = splitArray(urls);

    // 変換したURLを送信
    const data: { sourceId: string; targetId: string }[] = [];
    for (const u of splitUrls) {
      const target = await message.channel.send(u.join("\n"));
      data.push({ sourceId: message.id, targetId: target.id });
    }

    // 元メッセージと変換後メッセージの対応をDBに保存
    await prisma.xMessage.createMany({ data });

    logger.info({ data }, "X message converted successfully.");
  } catch (err) {
    logger.error({ err }, "Failed to convert X message.");
    throw err;
  }
};

/**
 * FxTwitterに変換後のメッセージを削除する。
 */
export const deleteXMessage = async (
  ...args: ClientEvents[Events.MessageDelete]
): Promise<void> => {
  const logger = getLogger();
  const message = args[0];
  try {
    const xMessages = await prisma.xMessage.findMany({
      where: { sourceId: message.id },
    });
    if (xMessages.length === 0) {
      logger.debug({ messageId: message.id }, "X converted message not found.");
      return;
    }
    for (const xMessage of xMessages) {
      const target = await message.channel.messages.fetch(xMessage.targetId);
      await target.delete();
      logger.info(
        { messageId: xMessage.targetId },
        "Deleted converted X message.",
      );
    }
    const { count } = await prisma.xMessage.deleteMany({
      where: { sourceId: message.id },
    });
    logger.info({ count }, "Deleted X message records from database.");
  } catch (err) {
    logger.error({ err }, "Failed to delete converted X message.");
    throw err;
  }
};

const splitArray = (arr: string[]): string[][] => {
  const maxLength = 5;
  const result: string[][] = [];
  for (let i = 0; i < arr.length; i += maxLength) {
    result.push(arr.slice(i, i + maxLength));
  }
  return result;
};
