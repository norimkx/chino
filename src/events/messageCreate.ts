import { createGiftCodeUrl } from "@/domain/services/giftCodeService";
import { convertXMessage } from "@/domain/services/xMessageService";
import { DiscordEvent } from "@/types/chino";
import { Events } from "discord.js";

export const event: DiscordEvent<Events.MessageCreate> = {
  name: Events.MessageCreate,
  once: false,
  execute: async (message) => {
    if (message.author.bot) return;
    await Promise.all([convertXMessage(message), createGiftCodeUrl(message)]);
  },
};
