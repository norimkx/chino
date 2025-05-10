import { DiscordEvent } from "@/types/chino";
import { ActivityType, Client, Events } from "discord.js";

export const event: DiscordEvent = {
  name: Events.ClientReady,
  once: true,
  execute: (client: Client) => {
    console.log(`Logged in as ${client.user?.tag ?? "anonymous"}.`);
    client.user?.setActivity("ティッピーをもふもふ中", {
      type: ActivityType.Custom,
    });
  },
};
