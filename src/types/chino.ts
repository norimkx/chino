import {
  ChatInputCommandInteraction,
  ClientEvents,
  SharedSlashCommand,
} from "discord.js";

export interface CommandModule {
  command: SlashCommand;
}

export interface SlashCommand {
  cooldown?: number;
  data: SharedSlashCommand;
  execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
}

export interface EventModule {
  event: DiscordEvent<keyof ClientEvents>;
}

export interface DiscordEvent<Event extends keyof ClientEvents> {
  name: Event;
  once: boolean;
  execute: (...args: ClientEvents[Event]) => void | Promise<void>;
}
