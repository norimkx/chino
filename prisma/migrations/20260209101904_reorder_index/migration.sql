/*
  Warnings:

  - A unique constraint covering the columns `[channelId,code]` on the table `GiftCode` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "GiftCode_code_channelId_key";

-- CreateIndex
CREATE UNIQUE INDEX "GiftCode_channelId_code_key" ON "GiftCode"("channelId", "code");
