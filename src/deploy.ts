import { logger } from "@/lib/logger";
import { CommandModule } from "@/types/chino";
import {
  REST,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
  RESTPostAPIContextMenuApplicationCommandsJSONBody,
  Routes,
} from "discord.js";
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";

dotenv.config();

const main = async (isGlobal = false): Promise<void> => {
  // 環境変数読み込み
  const token =
    (isGlobal ? process.env.CHINO_TOKEN : process.env.FUYU_TOKEN) ?? "";
  const clientId =
    (isGlobal ? process.env.CHINO_APP_ID : process.env.FUYU_APP_ID) ?? "";
  const guildId = process.env.GUILD_ID ?? "";

  if (!token || !clientId || (!guildId && !isGlobal)) {
    logger.error({ token, clientId, guildId }, "Failed to load variables");
    process.exit(1);
  }
  logger.info({ token, clientId, guildId }, "Loaded variables");

  // スラッシュコマンド読み込み
  const commands: (
    | RESTPostAPIChatInputApplicationCommandsJSONBody
    | RESTPostAPIContextMenuApplicationCommandsJSONBody
  )[] = [];
  const commandsPath = path.join(__dirname, "commands");
  const commandFiles = fs
    .readdirSync(commandsPath)
    .filter((file) => file.endsWith(".js") || file.endsWith(".ts"));

  for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const { command } = (await import(filePath)) as CommandModule;
    if ("data" in command && "execute" in command) {
      commands.push(command.data.toJSON());
      logger.info({ command: command.data.name }, "Loaded command");
    } else {
      logger.warn(
        { command: file },
        "Failed to load command: missing properties",
      );
    }
  }

  const rest = new REST().setToken(token);

  // コマンドをデプロイ
  try {
    logger.info(
      { count: commands.length, global: isGlobal },
      "Deploying commands",
    );
    const data = await rest.put(
      isGlobal
        ? Routes.applicationCommands(clientId)
        : Routes.applicationGuildCommands(clientId, guildId),
      { body: commands },
    );
    logger.info(
      { count: (data as unknown[]).length, global: isGlobal },
      "Deployed commands",
    );
    process.exit(0);
  } catch (err) {
    logger.error({ err }, "Failed to deploy commands");
    process.exit(1);
  }
};

const argv = process.argv;
const isGlobal = argv[2] === "global";

void main(isGlobal);
