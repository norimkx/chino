-- AlterTable
ALTER TABLE "HsrStaminaAlertState" ADD COLUMN     "notified6hFullTs" TIMESTAMPTZ(6),
ADD COLUMN     "notifiedFullTs" TIMESTAMPTZ(6);
