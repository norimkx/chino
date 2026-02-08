import { getLogger } from "@/lib/context";
import { prisma } from "@/lib/prisma";
import { ClientEvents, Events, MessageFlags } from "discord.js";

/**
 * X（旧Twitter）のリンクが含まれるメッセージに反応して、FxTwitterのリンクを送信する。
 */
export const convertXMessage = async (
  message: ClientEvents[Events.MessageCreate][0],
): Promise<void> => {
  const logger = getLogger();
  const sourceId = message.id;

  // 「twitter.com」「x.com」を「fxtwitter.com」に変換し、クエリパラメータを削除
  const regexp = /(https:\/\/)(twitter|x)(.com\/[\w]+\/status\/\d+)(\?\S*)?/g;
  const matches = [...message.content.matchAll(regexp)];

  if (matches.length === 0) {
    logger.debug({ sourceId }, "X message skip: URL not found");
    return;
  }

  const urls = matches.map((match) => `${match[1]}fxtwitter${match[3]}`);

  try {
    // 元メッセージの埋め込みを抑制
    await message.edit({ flags: MessageFlags.SuppressEmbeds });

    // URLを5個ずつに分割して送信
    const splitUrls = splitArray(urls);
    const results = await Promise.all(
      splitUrls.map((u) => message.channel.send(u.join("\n"))),
    );

    // DB保存用データ作成
    const data = results.map((target) => ({ sourceId, targetId: target.id }));

    // 元メッセージと変換後メッセージの対応をDBに保存
    await prisma.xMessage.createMany({ data });
    logger.info(
      { sourceId, targetCount: data.length },
      "X message convert success",
    );
  } catch (err) {
    logger.error({ err, sourceId }, "X message convert fail");
    throw err;
  }
};

/**
 * FxTwitterに変換後のメッセージを削除する。
 */
export const deleteXMessage = async (
  message: ClientEvents[Events.MessageDelete][0],
): Promise<void> => {
  const logger = getLogger();
  const sourceId = message.id;

  try {
    const xMessages = await prisma.xMessage.findMany({ where: { sourceId } });

    if (xMessages.length === 0) {
      logger.debug({ sourceId }, "X message skip: no converted message");
      return;
    }

    // 変換後メッセージの削除
    await Promise.all(
      xMessages.map(async (x) => {
        try {
          const target = await message.channel.messages.fetch(x.targetId);
          await target.delete();
          logger.info({ targetId: x.targetId }, "X message delete success");
        } catch {
          logger.info(
            { targetId: x.targetId },
            "X message delete skip: already deleted",
          );
        }
      }),
    );

    const { count } = await prisma.xMessage.deleteMany({ where: { sourceId } });
    logger.info({ sourceId, count }, "X message record delete success");
  } catch (err) {
    logger.error({ err, sourceId }, "X message delete fail");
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
