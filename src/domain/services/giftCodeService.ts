import { getLogger } from "@/lib/context";
import { prisma } from "@/lib/prisma";
import { ClientEvents, Events } from "discord.js";

/**
 * ギフトコード交換用URLを生成して送信する。
 */
export const createGiftCodeUrl = async (
  message: ClientEvents[Events.MessageCreate][0],
): Promise<void> => {
  const logger = getLogger();

  // 英数字以外が含まれていたら終了
  if (/[^A-Za-z0-9\s]/.test(message.content)) {
    logger.debug(
      { message: message.content },
      "Gift code skip: invalid characters",
    );
    return;
  }

  // ギフトコードは4文字以上
  const regexp = /\b[A-Za-z0-9]{4,}\b/g;
  const rawCodes = message.content.match(regexp);
  if (rawCodes == null) {
    logger.debug(
      { message: message.content },
      "Gift code skip: code not found",
    );
    return;
  }

  // メッセージの送信先がギフトコード対象チャンネルか確認
  const channel = await prisma.giftCodeChannel.findUnique({
    where: { id: message.channelId },
  });
  if (channel == null) {
    logger.debug(
      { channelId: message.channelId },
      "Gift code skip: unregistered channel",
    );
    return;
  }

  const codes = [...new Set(rawCodes)];

  // ギフトコードが新規か既出かを確認して分類
  try {
    const existingRecords = await prisma.giftCode.findMany({
      where: { channelId: channel.id, code: { in: codes } },
      select: { code: true },
    });

    const existingSet = new Set(existingRecords.map((r) => r.code));
    const newCodes = codes.filter((c) => !existingSet.has(c));
    const existingCodes = codes.filter((c) => existingSet.has(c));
    logger.info(
      { newCodes, existingCodes },
      "Gift code classification success",
    );

    // 新規コードをURLに変換、既出コードはそのまま出力
    // URLは "<>" で囲んで埋め込みを抑制する
    const urls = newCodes.map((code) => `<${channel.baseUrl}${code}>`);
    let text = urls.join("\n");
    if (existingCodes.length > 0) {
      text += `\n既出コード: ${existingCodes.join(", ")}`;
    }

    // URL等を送信
    await message.channel.send(text || "有効なコードがありませんでした");
    logger.info("Gift code send success");

    // 新規コードをDBに保存
    if (newCodes.length > 0) {
      const data = newCodes.map((code) => ({
        code,
        channelId: channel.id,
      }));
      const { count } = await prisma.giftCode.createMany({ data });
      logger.info({ count }, "Gift code record create success");
    }
  } catch (err) {
    logger.error({ err, messageId: message.id }, "Gift code processing fail");
  }
};
