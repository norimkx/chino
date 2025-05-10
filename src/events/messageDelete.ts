import { deleteXMessage } from "@/domain/service/xMessageService";
import { Events, Message } from "discord.js";

export const event: Chino.Event = {
  name: Events.MessageDelete,
  once: false,
  execute: async (message: Message) => {
    if (message.author.bot) return;
    await deleteXMessage(message);
  },
};
