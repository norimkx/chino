import { getLogger } from "@/lib/context";
import { DiscordEvent } from "@/types/chino";
import { ActivityType, Events } from "discord.js";

export const event: DiscordEvent<Events.ClientReady> = {
  name: Events.ClientReady,
  once: true,
  execute: (client) => {
    const logger = getLogger();
    logger.info({ userTag: client.user.tag }, "Bot login success");
    client.user.setActivity("ティッピーをもふもふ中", {
      type: ActivityType.Custom,
    });
  },
};
