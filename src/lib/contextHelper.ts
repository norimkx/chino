import { storage } from "@/lib/context";
import { logger } from "@/lib/logger";
import { DiscordEvent } from "@/types/chino";
import { ClientEvents } from "discord.js";
import { randomUUID } from "node:crypto";

export const wrapEvent = (
  event: DiscordEvent<keyof ClientEvents>,
  ...args: ClientEvents[typeof event.name]
) => {
  const requestId = `event-${event.name}-${randomUUID().split("-")[0]}`;
  const childLogger = logger.child({ requestId });
  return storage.run({ requestId, logger: childLogger }, async () => {
    try {
      await event.execute(...args);
    } catch (err) {
      childLogger.error({ err }, "Event execution failed.");
    }
  });
};

export const wrapCronJob = (jobName: string, tickFn: () => Promise<void>) => {
  return async () => {
    const requestId = `cron-${jobName}-${randomUUID().split("-")[0]}`;
    const childLogger = logger.child({ requestId });
    await storage.run({ requestId, logger: childLogger }, async () => {
      try {
        childLogger.info({ jobName }, "Starting cron job.");
        await tickFn();
        childLogger.info({ jobName }, "Completed cron job.");
      } catch (err) {
        childLogger.error({ jobName, err }, "Failed to complete cron job.");
      }
    });
  };
};
