import { prisma } from "@/domain/prisma";
import { ClientEvents, Events, MessageFlags } from "discord.js";

/**
 * X（旧 Twitter）のリンクが含まれるメッセージに反応して、FxTwitter のリンクを送信する。
 */
export const convertXMessage = async (
  ...args: ClientEvents[Events.MessageCreate]
): Promise<void> => {
  const message = args[0];

  // 「twitter.com」「x.com」を「fxtwitter.com」に変換し、クエリパラメータを削除
  const regexp = /(https:\/\/)(twitter|x)(.com\/[\w]+\/status\/\d+)(\?\S*)?/g;
  const matches = message.content.matchAll(regexp);
  const urls: string[] = [];
  for (const match of matches) {
    urls.push(`${match[1]}fxtwitter${match[3]}`);
  }

  // X の URL が含まれていなければ終了
  if (urls.length === 0) return;

  try {
    // 元メッセージの埋め込みを抑制
    await message.edit({ flags: MessageFlags.SuppressEmbeds });

    // URL を 5 個ずつに分割
    const splitUrls = splitArray(urls);

    // 変換した URL を送信
    const data: { sourceId: string; targetId: string }[] = [];
    for (const u of splitUrls) {
      const target = await message.channel.send(u.join("\n"));
      data.push({ sourceId: message.id, targetId: target.id });
    }

    // 永続化
    await prisma.xMessage.createMany({ data });
  } catch (error) {
    console.error(error);
  }
};

/**
 * FxTwitter に変換後のメッセージを削除する。
 */
export const deleteXMessage = async (
  ...args: ClientEvents[Events.MessageDelete]
): Promise<void> => {
  const message = args[0];
  try {
    const xMessages = await prisma.xMessage.findMany({
      where: { sourceId: message.id },
    });
    for (const xMessage of xMessages) {
      const target = await message.channel.messages.fetch(xMessage.targetId);
      await target.delete();
    }
    await prisma.xMessage.deleteMany({ where: { sourceId: message.id } });
  } catch (error) {
    console.error(error);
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
