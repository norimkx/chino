import { CommandModule, EventModule, WebhookModule } from "@/types/chino";
import {
  Client,
  Collection,
  GatewayIntentBits,
  Partials,
  WebhookClient,
} from "discord.js";
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";

dotenv.config();

const main = async (): Promise<void> => {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.GuildMessageReactions,
      GatewayIntentBits.MessageContent,
    ],
    partials: [Partials.Channel, Partials.Message, Partials.Reaction],
  });
  client.commands = new Collection();
  client.cooldowns = new Collection();

  // スラッシュコマンド読み込み
  const commandsPath = path.join(__dirname, "commands");
  const commandFiles = fs
    .readdirSync(commandsPath)
    .filter((file) => file.endsWith(".js"));

  for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const { command } = (await import(filePath)) as CommandModule;
    if ("data" in command && "execute" in command) {
      client.commands.set(command.data.name, command);
    } else {
      console.log(
        `[WARNING] The command at ${filePath} is missing a required "data" or "execute" property.`,
      );
    }
  }

  // イベント処理読み込み
  const eventsPath = path.join(__dirname, "events");
  const eventFiles = fs
    .readdirSync(eventsPath)
    .filter((file) => file.endsWith(".js"));

  for (const file of eventFiles) {
    const filePath = path.join(eventsPath, file);
    const { event } = (await import(filePath)) as EventModule;
    if (event.once) {
      client.once(event.name, (...args) => {
        void event.execute(...args);
      });
    } else {
      client.on(event.name, (...args) => {
        void event.execute(...args);
      });
    }
  }

  void client.login();

  // ウェブフック
  const webhookUrl = process.env.WEBHOOK_URL;
  if (!webhookUrl) return;
  const webhookClient = new WebhookClient({ url: webhookUrl });

  const webhooksPath = path.join(__dirname, "webhooks");
  const webhookFiles = fs
    .readdirSync(webhooksPath)
    .filter((file) => file.endsWith(".js"));

  for (const file of webhookFiles) {
    const filePath = path.join(webhooksPath, file);
    const { webhook } = (await import(filePath)) as WebhookModule;
    void webhook.execute(webhookClient);
  }
};

void main();
