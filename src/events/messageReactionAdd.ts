import { addRole } from "@/domain/service/reactionRoleService";
import { DiscordEvent } from "@/types/chino";
import { Events, MessageReaction, User } from "discord.js";

export const event: DiscordEvent = {
  name: Events.MessageReactionAdd,
  once: false,
  execute: async (reaction: MessageReaction, user: User) => {
    await addRole(reaction, user);
  },
};
