/*
  Warnings:

  - A unique constraint covering the columns `[code,channelId]` on the table `GiftCode` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "GiftCode_code_channelId_key" ON "GiftCode"("code", "channelId");

-- CreateIndex
CREATE INDEX "XMessage_sourceId_idx" ON "XMessage"("sourceId");
