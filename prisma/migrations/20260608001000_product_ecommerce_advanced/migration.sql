CREATE TYPE "ProductApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "InventoryMovementType" AS ENUM ('RESTOCK', 'ADJUSTMENT', 'SALE', 'RETURN', 'DAMAGE');

ALTER TABLE "Product"
  ADD COLUMN "approvalStatus" "ProductApprovalStatus" NOT NULL DEFAULT 'APPROVED',
  ADD COLUMN "submittedAt" TIMESTAMP(3),
  ADD COLUMN "reviewedAt" TIMESTAMP(3),
  ADD COLUMN "reviewedBy" TEXT,
  ADD COLUMN "barcode" TEXT,
  ADD COLUMN "gtin" TEXT,
  ADD COLUMN "brand" TEXT,
  ADD COLUMN "model" TEXT,
  ADD COLUMN "seoTitle" TEXT,
  ADD COLUMN "seoDescription" TEXT,
  ADD COLUMN "weightGram" INTEGER,
  ADD COLUMN "lengthCm" DOUBLE PRECISION,
  ADD COLUMN "widthCm" DOUBLE PRECISION,
  ADD COLUMN "heightCm" DOUBLE PRECISION,
  ADD COLUMN "lowStockThreshold" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "publishStartsAt" TIMESTAMP(3),
  ADD COLUMN "publishEndsAt" TIMESTAMP(3);

CREATE INDEX "Product_approvalStatus_idx" ON "Product"("approvalStatus");
CREATE INDEX "Product_barcode_idx" ON "Product"("barcode");
CREATE INDEX "Product_gtin_idx" ON "Product"("gtin");

CREATE TABLE "ProductAttributeDefinition" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductAttributeDefinition_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductAttributeDefinition_name_key" ON "ProductAttributeDefinition"("name");

CREATE TABLE "ProductAttributeValue" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "definitionId" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  CONSTRAINT "ProductAttributeValue_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductAttributeValue_productId_definitionId_key" ON "ProductAttributeValue"("productId", "definitionId");
CREATE INDEX "ProductAttributeValue_definitionId_idx" ON "ProductAttributeValue"("definitionId");

ALTER TABLE "ProductAttributeValue"
  ADD CONSTRAINT "ProductAttributeValue_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProductAttributeValue"
  ADD CONSTRAINT "ProductAttributeValue_definitionId_fkey"
  FOREIGN KEY ("definitionId") REFERENCES "ProductAttributeDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "InventoryMovement" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "variantId" TEXT,
  "type" "InventoryMovementType" NOT NULL,
  "quantity" INTEGER NOT NULL,
  "balanceAfter" INTEGER NOT NULL,
  "note" TEXT,
  "actorId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InventoryMovement_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "InventoryMovement_productId_createdAt_idx" ON "InventoryMovement"("productId", "createdAt");
CREATE INDEX "InventoryMovement_variantId_idx" ON "InventoryMovement"("variantId");

ALTER TABLE "InventoryMovement"
  ADD CONSTRAINT "InventoryMovement_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "InventoryMovement"
  ADD CONSTRAINT "InventoryMovement_variantId_fkey"
  FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
