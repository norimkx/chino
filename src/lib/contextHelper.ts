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
      childLogger.debug({ eventName: event.name }, "Event execute start");
      await event.execute(...args);
      childLogger.debug({ eventName: event.name }, "Event execute success");
    } catch (err) {
      childLogger.error({ err, eventName: event.name }, "Event execute fail");
    }
  });
};

export const wrapCronJob = (jobName: string, tickFn: () => Promise<void>) => {
  return async () => {
    const requestId = `cron-${jobName}-${randomUUID().split("-")[0]}`;
    const childLogger = logger.child({ requestId });
    await storage.run({ requestId, logger: childLogger }, async () => {
      try {
        childLogger.info({ jobName }, "Cron job start");
        await tickFn();
        childLogger.info({ jobName }, "Cron job success");
      } catch (err) {
        childLogger.error({ err, jobName }, "Cron job fail");
      }
    });
  };
};
