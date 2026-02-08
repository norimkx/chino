import { logger } from "@/lib/logger";
import { CommandModule } from "@/types/chino";
import {
  REST,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
  Routes,
} from "discord.js";
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";

dotenv.config();

const main = async (isGlobal = false): Promise<void> => {
  // 環境変数読み込み
  const token = isGlobal ? process.env.CHINO_TOKEN : process.env.FUYU_TOKEN;
  const clientId = isGlobal
    ? process.env.CHINO_APP_ID
    : process.env.FUYU_APP_ID;
  const guildId = isGlobal ? "" : process.env.GUILD_ID;

  if (!token || !clientId || !guildId) {
    throw new Error("Could not get environment variables.");
  }

  // スラッシュコマンド読み込み
  const commands: RESTPostAPIChatInputApplicationCommandsJSONBody[] = [];
  const commandsPath = path.join(__dirname, "commands");
  const commandFiles = fs
    .readdirSync(commandsPath)
    .filter((file) => file.endsWith(".js") || file.endsWith(".ts"));

  for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const { command } = (await import(filePath)) as CommandModule;
    if ("data" in command && "execute" in command) {
      commands.push(command.data.toJSON());
    } else {
      logger.warn(
        `The command at ${filePath} is missing a required "data" or "execute" property.`,
      );
    }
  }

  const rest = new REST().setToken(token);

  // コマンドをデプロイ
  try {
    logger.info(
      `Deploying commands ${isGlobal ? "globally" : "to the guild"}.`,
    );
    logger.info(
      `Started refreshing ${commands.length.toFixed()} application (/) commands.`,
    );
    const data = await rest.put(
      isGlobal
        ? Routes.applicationCommands(clientId)
        : Routes.applicationGuildCommands(clientId, guildId),
      { body: commands },
    );
    logger.info(
      `Successfully reloaded ${(data as unknown[]).length.toFixed()} application (/) commands.`,
    );
  } catch (err) {
    logger.error({ err }, "Failed to deploy commands.");
  }
};

const argv = process.argv;
const isGlobal = argv[2] === "global";

void main(isGlobal);
