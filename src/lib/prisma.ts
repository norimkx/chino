import { storage } from "@/lib/context";
import { logger } from "@/lib/logger";
import { PrismaClient } from "@prisma/client";

const prismaClient = new PrismaClient({
  log: ["info", "warn", "error"],
});

export const prisma = prismaClient.$extends({
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        const store = storage.getStore();
        const requestId = store?.requestId ?? "system";
        const log = store?.logger ?? logger;

        const start = Date.now();
        try {
          const result = await query(args);
          const duration = Date.now() - start;
          log.info(
            {
              requestId,
              model,
              operation,
              args,
              duration: `${duration.toFixed()}ms`,
            },
            `Prisma ${model}.${operation}`,
          );
          return result;
        } catch (err) {
          const duration = Date.now() - start;
          log.error(
            {
              requestId,
              model,
              operation,
              args,
              duration: `${duration.toFixed()}ms`,
              err,
            },
            `Prisma ${model}.${operation} Failed`,
          );
          throw err;
        }
      },
    },
  },
});
