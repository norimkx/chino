import { createGiftCodeUrl } from "@/services/giftCodeService";
import { convertXMessage } from "@/services/xMessageService";
import { DiscordEvent } from "@/types/chino";
import { Events } from "discord.js";

export const event: DiscordEvent<Events.MessageCreate> = {
  name: Events.MessageCreate,
  once: false,
  execute: async (message) => {
    if (message.author.bot) return;
    await Promise.all([createGiftCodeUrl(message), convertXMessage(message)]);
  },
};
