/*
  Warnings:

  - A unique constraint covering the columns `[messageId,emoji]` on the table `ReactionRole` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "ReactionRole_messageId_emoji_key" ON "ReactionRole"("messageId", "emoji");
