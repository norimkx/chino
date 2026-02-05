import { prisma } from "@/domain/prisma";
import { getLogger } from "@/lib/context";
import { GiftCodeChannel } from "@prisma/client";

let giftCodeChannels: GiftCodeChannel[] | undefined;

export const fetchGiftCodeChannels = async (): Promise<GiftCodeChannel[]> => {
  giftCodeChannels = await prisma.giftCodeChannel.findMany();
  getLogger().info(
    { count: giftCodeChannels.length },
    "Fetched gift code channels from database.",
  );
  return giftCodeChannels;
};

export const loadGiftCodeChannels = async (): Promise<GiftCodeChannel[]> => {
  return giftCodeChannels ?? (await fetchGiftCodeChannels());
};
