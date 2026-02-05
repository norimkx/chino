import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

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
  console.log("seeded", result);
};

void main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err: unknown) => {
    console.error("seed failed", err);
    await prisma.$disconnect();
    process.exit(1);
  });
