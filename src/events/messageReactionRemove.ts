import { removeRole } from "@/domain/service/reactionRoleService";
import { Events, MessageReaction, User } from "discord.js";

export const event: Chino.Event = {
  name: Events.MessageReactionRemove,
  once: false,
  execute: async (reaction: MessageReaction, user: User) => {
    await removeRole(reaction, user);
  },
};
