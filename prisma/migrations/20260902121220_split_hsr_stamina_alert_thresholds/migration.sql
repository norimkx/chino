/*
  Warnings:

  - You are about to drop the column `notifiedStaminaFullTs` on the `HsrStaminaAlertState` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "HsrStaminaAlertState" DROP COLUMN "notifiedStaminaFullTs",
ADD COLUMN     "notified10mFullTs" TIMESTAMPTZ(6),
ADD COLUMN     "notified2hFullTs" TIMESTAMPTZ(6);
