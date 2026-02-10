import { wrapEvent } from "@/lib/contextHelper";
import { logger } from "@/lib/logger";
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
  logger.info("Starting bot");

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
  logger.info("Loading commands");
  const commandsPath = path.join(__dirname, "commands");
  const commandFiles = fs
    .readdirSync(commandsPath)
    .filter((file) => file.endsWith(".js") || file.endsWith(".ts"));

  for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const { command } = (await import(filePath)) as CommandModule;
    if ("data" in command && "execute" in command) {
      client.commands.set(command.data.name, command);
      logger.info({ command: command.data.name }, "Loaded command");
    } else {
      logger.warn(
        { command: file },
        "Failed to load command: missing properties",
      );
    }
  }

  // イベント処理読み込み
  logger.info("Loading events");
  const eventsPath = path.join(__dirname, "events");
  const eventFiles = fs
    .readdirSync(eventsPath)
    .filter((file) => file.endsWith(".js") || file.endsWith(".ts"));

  for (const file of eventFiles) {
    const filePath = path.join(eventsPath, file);
    const { event } = (await import(filePath)) as EventModule;
    if (event.once) {
      client.once(event.name, (...args) => {
        void wrapEvent(event, ...args);
      });
      logger.info({ event: event.name, once: true }, "Loaded event");
    } else {
      client.on(event.name, (...args) => {
        void wrapEvent(event, ...args);
      });
      logger.info({ event: event.name }, "Loaded event");
    }
  }

  // ウェブフック
  logger.info("Executing webhooks");

  const webhookUrl = process.env.WEBHOOK_URL;
  if (!webhookUrl) {
    logger.fatal("Failed to load env.WEBHOOK_URL");
    process.exit(1);
  }

  const webhookClient = new WebhookClient({ url: webhookUrl });

  const webhooksPath = path.join(__dirname, "webhooks");
  const webhookFiles = fs
    .readdirSync(webhooksPath)
    .filter((file) => file.endsWith(".js") || file.endsWith(".ts"));

  for (const file of webhookFiles) {
    const filePath = path.join(webhooksPath, file);
    const { webhook } = (await import(filePath)) as WebhookModule;
    void webhook.execute(webhookClient);
    logger.info({ webhook: file }, "Executed webhook");
  }

  void client.login();

  logger.info("Started bot");
};

// --- 未処理のエラーをキャッチする設定 ---

// 1. 同期コード内での未キャッチ例外
process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Uncaught exception");
  process.exit(1);
});

// 2. 非同期コード（Promise）での未処理の拒否
process.on("unhandledRejection", (reason, promise) => {
  logger.error({ reason, promise }, "Unhandled rejection");
});

// 3. 正常終了（SIGTERMなど）のハンドル
process.on("SIGTERM", () => {
  logger.info("Received SIGTERM");
  process.exit(0);
});

void main();
