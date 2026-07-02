-- CreateTable
CREATE TABLE "ShopPayoutAccount" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "bankAccount" TEXT NOT NULL,
    "bankAccName" TEXT NOT NULL,
    "label" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopPayoutAccount_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ShopPayoutAccount_shopId_isActive_idx" ON "ShopPayoutAccount"("shopId", "isActive");

-- CreateIndex
CREATE INDEX "ShopPayoutAccount_shopId_isDefault_idx" ON "ShopPayoutAccount"("shopId", "isDefault");

-- AddForeignKey
ALTER TABLE "ShopPayoutAccount" ADD CONSTRAINT "ShopPayoutAccount_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;
