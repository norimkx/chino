import { SlashCommand } from "@/types/chino";
import { Collection } from "discord.js";

declare module "discord.js" {
  interface Client {
    commands: Collection<string, SlashCommand>;
    cooldowns: Collection<string, Collection<string, number>>;
  }
}
