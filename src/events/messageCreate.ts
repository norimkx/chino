import { createGiftCodeUrl } from "@/domain/service/giftCodeService";
import { convertXMessage } from "@/domain/service/xMessageService";
import { Events, Message } from "discord.js";

export const event: Chino.Event = {
  name: Events.MessageCreate,
  once: false,
  execute: async (message: Message) => {
    if (message.author.bot) return;
    await convertXMessage(message);
    await createGiftCodeUrl(message);
  },
};
