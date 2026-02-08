import { addRole } from "@/domain/services/reactionRoleService";
import { DiscordEvent } from "@/types/chino";
import { Events } from "discord.js";

export const event: DiscordEvent<Events.MessageReactionAdd> = {
  name: Events.MessageReactionAdd,
  once: false,
  execute: async (reaction, user) => {
    if (user.bot) return;

    if (reaction.partial) {
      await reaction.fetch();
    }

    await addRole(reaction, user);
  },
};
