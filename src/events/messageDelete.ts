import { deleteXMessage } from "@/domain/service/xMessageService";
import { DiscordEvent } from "@/types/chino";
import { Events } from "discord.js";

export const event: DiscordEvent<Events.MessageDelete> = {
  name: Events.MessageDelete,
  once: false,
  execute: async (message) => {
    if (message.author?.bot) return;
    await deleteXMessage(message);
  },
};
