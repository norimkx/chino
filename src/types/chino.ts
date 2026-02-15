import {
  ChatInputCommandInteraction,
  ClientEvents,
  ContextMenuCommandBuilder,
  ContextMenuCommandInteraction,
  SharedSlashCommand,
  WebhookClient,
} from "discord.js";

export interface CommandModule {
  command: SlashCommand | ContextMenuCommand;
}

export interface SlashCommand {
  cooldown?: number;
  data: SharedSlashCommand;
  execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
}

export interface ContextMenuCommand {
  cooldown?: number;
  data: ContextMenuCommandBuilder;
  execute: (interaction: ContextMenuCommandInteraction) => Promise<void>;
}

export interface EventModule {
  event: DiscordEvent<keyof ClientEvents>;
}

export interface DiscordEvent<Event extends keyof ClientEvents> {
  name: Event;
  once: boolean;
  execute: (...args: ClientEvents[Event]) => void | Promise<void>;
}

export interface WebhookModule {
  webhook: DiscordWebhook;
}

export interface DiscordWebhook {
  execute: (webhookClient: WebhookClient) => void | Promise<void>;
}
