import { createGiftCodeUrl } from "@/domain/service/giftCodeService";
import { convertXMessage } from "@/domain/service/xMessageService";
import { DiscordEvent } from "@/types/chino";
import { Events, Message } from "discord.js";

export const event: DiscordEvent = {
  name: Events.MessageCreate,
  once: false,
  execute: async (message: Message) => {
    if (message.author.bot) return;
    await convertXMessage(message);
    await createGiftCodeUrl(message);
  },
};
