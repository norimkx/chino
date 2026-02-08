import { removeRole } from "@/domain/services/reactionRoleService";
import { DiscordEvent } from "@/types/chino";
import { Events } from "discord.js";

export const event: DiscordEvent<Events.MessageReactionRemove> = {
  name: Events.MessageReactionRemove,
  once: false,
  execute: async (reaction, user) => {
    if (user.bot) return;

    if (reaction.partial) {
      await reaction.fetch();
    }

    await removeRole(reaction, user);
  },
};
