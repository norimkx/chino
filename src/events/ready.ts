import { DiscordEvent } from "@/types/chino";
import { ActivityType, Events } from "discord.js";

export const event: DiscordEvent<Events.ClientReady> = {
  name: Events.ClientReady,
  once: true,
  execute: (client) => {
    console.log(`Logged in as ${client.user.tag}.`);
    client.user.setActivity("ティッピーをもふもふ中", {
      type: ActivityType.Custom,
    });
  },
};
