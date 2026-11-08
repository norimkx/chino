import { createGiftCodeUrl } from "@/services/giftCodeService";
import { DiscordEvent } from "@/types/chino";
import { Events } from "discord.js";

export const event: DiscordEvent<Events.MessageCreate> = {
  name: Events.MessageCreate,
  once: false,
  execute: async (message) => {
    if (message.author.bot) return;
    await createGiftCodeUrl(message);
  },
};
