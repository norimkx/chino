import { ContextMenuCommand, SlashCommand } from "@/types/chino";
import { Collection } from "discord.js";

declare module "discord.js" {
  interface Client {
    commands: Collection<string, SlashCommand | ContextMenuCommand>;
    cooldowns: Collection<string, Collection<string, number>>;
  }
}
