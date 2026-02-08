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
  const token =
    (isGlobal ? process.env.CHINO_TOKEN : process.env.FUYU_TOKEN) ?? "";
  const clientId =
    (isGlobal ? process.env.CHINO_APP_ID : process.env.FUYU_APP_ID) ?? "";
  const guildId = process.env.GUILD_ID ?? "";

  if (!token || !clientId || (!guildId && !isGlobal)) {
    logger.error({ token, clientId, guildId }, "Variables load fail");
    throw new Error("Variables load fail");
  }
  logger.info({ token, clientId, guildId }, "Variables load");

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
      logger.warn({ file }, "Command load fail: missing properties");
    }
  }

  const rest = new REST().setToken(token);

  // コマンドをデプロイ
  try {
    logger.info(
      { count: commands.length, global: isGlobal },
      "Command deploy start",
    );
    const data = await rest.put(
      isGlobal
        ? Routes.applicationCommands(clientId)
        : Routes.applicationGuildCommands(clientId, guildId),
      { body: commands },
    );
    logger.info(
      { count: (data as unknown[]).length, global: isGlobal },
      "Command deploy success",
    );
  } catch (err) {
    logger.error({ err }, "Command deploy fail");
  }
};

const argv = process.argv;
const isGlobal = argv[2] === "global";

void main(isGlobal);
