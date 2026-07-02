-- Product ecommerce fields
ALTER TABLE "Product"
  ADD COLUMN "sku" TEXT,
  ADD COLUMN "costPrice" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "listPrice" INTEGER,
  ADD COLUMN "taxRatePct" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "discountType" TEXT,
  ADD COLUMN "discountValue" INTEGER,
  ADD COLUMN "discountStartsAt" TIMESTAMP(3),
  ADD COLUMN "discountEndsAt" TIMESTAMP(3);

CREATE INDEX "Product_sku_idx" ON "Product"("sku");

ALTER TABLE "ProductImage"
  ADD COLUMN "isCover" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "ProductVariant"
  ADD COLUMN "costPrice" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "listPrice" INTEGER,
  ADD COLUMN "taxRatePct" DOUBLE PRECISION;
