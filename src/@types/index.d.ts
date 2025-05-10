import {
  ChatInputCommandInteraction,
  ClientEvents,
  Collection,
  SlashCommandBuilder,
  SlashCommandOptionsOnlyBuilder,
  SlashCommandSubcommandsOnlyBuilder,
} from "discord.js";

declare module "discord.js" {
  interface Client {
    commands: Collection<string, Chino.SlashCommand>;
    cooldowns: Collection<string, Collection<string, number>>;
  }
}

declare global {
  namespace Chino {
    interface CommandModule {
      command: SlashCommand;
    }

    interface SlashCommand {
      cooldown?: number;
      data:
        | SlashCommandBuilder
        | SlashCommandOptionsOnlyBuilder
        | SlashCommandSubcommandsOnlyBuilder;
      execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
    }

    interface EventModule {
      event: Event;
    }

    interface Event {
      name: keyof ClientEvents;
      once: boolean;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      execute: (...args: any[]) => void | Promise<void>;
    }
  }
}
