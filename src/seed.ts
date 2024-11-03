import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const main = async (): Promise<void> => {
  const giftCodeChTest = await prisma.giftCodeChannel.upsert({
    where: { id: "1221504439999922178" },
    update: {},
    create: {
      id: "1221504439999922178",
      name: "test",
      baseUrl: "https://hsr.hoyoverse.com/gift?code=",
    },
  });
  console.log({ giftCodeChTest });
};

void main()
  .then(async (): Promise<void> => {
    await prisma.$disconnect();
  })
  .catch(async (e): Promise<void> => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
