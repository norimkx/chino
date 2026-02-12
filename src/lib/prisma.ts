import { PrismaClient } from "@/generated/prisma/client";
import { getLogger } from "@/lib/context";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prismaClient = new PrismaClient({
  adapter,
  log: ["info", "warn", "error"],
});

export const prisma = prismaClient.$extends({
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        const logger = getLogger();
        const start = Date.now();
        try {
          const result = await query(args);
          const duration = Date.now() - start;
          logger.info(
            { args, duration: `${duration.toFixed()}ms` },
            `Prisma ${model}.${operation}`,
          );
          return result;
        } catch (err) {
          const duration = Date.now() - start;
          logger.error(
            { err, args, duration: `${duration.toFixed()}ms` },
            `Prisma ${model}.${operation} failed`,
          );
          throw err;
        }
      },
    },
  },
});
