import { storage } from "@/lib/context";
import { logger } from "@/lib/logger";
import { DiscordEvent } from "@/types/chino";
import { ClientEvents } from "discord.js";
import { randomUUID } from "node:crypto";

export const wrapEvent = (
  event: DiscordEvent<keyof ClientEvents>,
  ...args: ClientEvents[typeof event.name]
) => {
  const traceId = randomUUID();
  const childLogger = logger.child({ traceId });
  return storage.run({ logger: childLogger, traceId }, async () => {
    try {
      childLogger.debug({ event: event.name }, "Processing event");
      await event.execute(...args);
      childLogger.debug({ event: event.name }, "Processed event");
    } catch (err) {
      childLogger.error({ err, event: event.name }, "Failed to process event");
    }
  });
};

export const wrapCronJob = (job: string, tickFn: () => Promise<void>) => {
  return async () => {
    const traceId = randomUUID();
    const childLogger = logger.child({ traceId });
    await storage.run({ logger: childLogger, traceId }, async () => {
      try {
        childLogger.info({ job }, "Starting cron job");
        await tickFn();
        childLogger.info({ job }, "Finished cron job");
      } catch (err) {
        childLogger.error({ err, job }, "Failed cron job");
      }
    });
  };
};
