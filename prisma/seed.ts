import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

const main = async (): Promise<void> => {
  const result = await prisma.giftCodeChannel.upsert({
    where: { id: "1221504439999922178" },
    update: {},
    create: {
      id: "1221504439999922178",
      name: "test",
      baseUrl: "https://hsr.hoyoverse.com/gift?code=",
    },
  });
  console.log("Seeding success", result);
};

void main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err: unknown) => {
    console.error("Seeding fail", err);
    await prisma.$disconnect();
    process.exit(1);
  });
