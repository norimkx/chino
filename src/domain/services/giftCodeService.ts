import { loadGiftCodeChannels } from "@/domain/models/giftCodeChannelModel";
import { prisma } from "@/domain/prisma";
import { getLogger } from "@/lib/context";
import { ClientEvents, Events } from "discord.js";

/**
 * ギフトコード交換用URLを生成して送信する。
 */
export const createGiftCodeUrl = async (
  ...args: ClientEvents[Events.MessageCreate]
): Promise<void> => {
  const logger = getLogger();

  const message = args[0];

  const giftCodeChannels = await loadGiftCodeChannels();
  const channel = giftCodeChannels.find((c) => c.id === message.channelId);
  if (channel == null) {
    logger.debug(
      { channelId: message.channelId },
      "Channel is not registered for gift code processing, skipping.",
    );
    return;
  }

  // 英数字以外が含まれていたら終了
  if (/[^A-Za-z0-9\s]/.test(message.content)) {
    logger.debug(
      { message: message.content },
      "Message contains non-alphanumeric characters, skipping gift code processing.",
    );
    return;
  }

  // ギフトコードは4文字以上
  const regexp = /\b[A-Za-z0-9]{4,}\b/g;
  const rawCodes = message.content.match(regexp);
  if (rawCodes == null) {
    logger.debug(
      { message: message.content },
      "Gift codes not found in the message, skipping.",
    );
    return;
  }

  const codes = [...new Set(rawCodes)];
  const newCodes: string[] = [];
  const existingCodes: string[] = [];

  // ギフトコードが新規か既出かを確認して分類
  try {
    const giftCodes = await prisma.giftCode.findMany({
      where: { channelId: channel.id },
      select: { code: true },
    });
    logger.info(
      { channelId: channel.id, count: giftCodes.length },
      "Fetched existing gift codes from the database.",
    );
    for (const code of codes) {
      if (giftCodes.some((c) => c.code === code)) {
        existingCodes.push(code);
      } else {
        newCodes.push(code);
      }
    }
    logger.info(
      { newCodes, existingCodes },
      "Classified gift codes into new and existing.",
    );
  } catch (err) {
    logger.error({ err }, "Failed to fetch existing gift codes.");
    return;
  }

  // 新規コードをURLに変換、既出コードはそのまま出力
  // URLは "<>" で囲んで埋め込みを抑制する
  const urls = newCodes.map((code) => `<${channel.baseUrl}${code}>`);
  let text = urls.join("\n");
  if (existingCodes.length > 0) {
    text += `\n既出コード: ${existingCodes.join(", ")}`;
  }

  try {
    // URL等を送信
    await message.channel.send(text);
    logger.info("Sent gift code URLs to the channel.");

    if (newCodes.length === 0) {
      logger.info("No new gift codes to save. Exiting.");
      return;
    }

    // 新規コードをDBに保存
    logger.info({ codes }, "Saving new gift codes to the database.");
    const data = codes.map((code) => ({
      code,
      channelId: channel.id,
    }));
    const { count } = await prisma.giftCode.createMany({ data });
    logger.info({ count }, "Saved new gift codes to the database.");
  } catch (err) {
    logger.error({ err }, "Failed to send gift code URLs or save new codes.");
  }
};
