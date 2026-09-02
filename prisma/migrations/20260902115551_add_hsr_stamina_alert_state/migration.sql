-- CreateTable
CREATE TABLE "HsrStaminaAlertState" (
    "id" INTEGER NOT NULL,
    "notifiedStaminaFullTs" TIMESTAMPTZ(6),
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "HsrStaminaAlertState_pkey" PRIMARY KEY ("id")
);
