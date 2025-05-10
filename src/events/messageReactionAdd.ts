import { addRole } from "@/domain/service/reactionRoleService";
import { Events, MessageReaction, User } from "discord.js";

export const event: Chino.Event = {
  name: Events.MessageReactionAdd,
  once: false,
  execute: async (reaction: MessageReaction, user: User) => {
    await addRole(reaction, user);
  },
};
