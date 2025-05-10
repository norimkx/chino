import { deleteXMessage } from "@/domain/service/xMessageService";
import { DiscordEvent } from "@/types/chino";
import { Events, Message } from "discord.js";

export const event: DiscordEvent = {
  name: Events.MessageDelete,
  once: false,
  execute: async (message: Message) => {
    if (message.author.bot) return;
    await deleteXMessage(message);
  },
};
