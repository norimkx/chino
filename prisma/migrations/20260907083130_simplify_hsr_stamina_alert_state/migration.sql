/*
  Warnings:

  - You are about to drop the column `notified10mFullTs` on the `HsrStaminaAlertState` table. All the data in the column will be lost.
  - You are about to drop the column `notified2hFullTs` on the `HsrStaminaAlertState` table. All the data in the column will be lost.
  - You are about to drop the column `notified6hFullTs` on the `HsrStaminaAlertState` table. All the data in the column will be lost.
  - You are about to drop the column `notifiedFullTs` on the `HsrStaminaAlertState` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "HsrStaminaAlertState" DROP COLUMN "notified10mFullTs",
DROP COLUMN "notified2hFullTs",
DROP COLUMN "notified6hFullTs",
DROP COLUMN "notifiedFullTs",
ADD COLUMN     "lastNotifiedFullTs" TIMESTAMPTZ(6),
ADD COLUMN     "lastNotifiedThreshold" TEXT;
