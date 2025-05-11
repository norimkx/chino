import { addRole } from "@/domain/services/reactionRoleService";
import { DiscordEvent } from "@/types/chino";
import { Events } from "discord.js";

export const event: DiscordEvent<Events.MessageReactionAdd> = {
  name: Events.MessageReactionAdd,
  once: false,
  execute: async (...args) => {
    await addRole(...args);
  },
};
