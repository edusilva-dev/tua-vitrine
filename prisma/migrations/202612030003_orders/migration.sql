CREATE TYPE "OrderStatus" AS ENUM ('NEW', 'CONFIRMED', 'COMPLETED', 'CANCELED');

ALTER TABLE "Store" ADD COLUMN "lastOrderNumber" INTEGER NOT NULL DEFAULT 1000;

CREATE TABLE "Order" (
  "id" UUID NOT NULL,
  "storeId" UUID NOT NULL,
  "sessionId" UUID,
  "number" INTEGER NOT NULL,
  "status" "OrderStatus" NOT NULL DEFAULT 'NEW',
  "contentHash" TEXT NOT NULL,
  "subtotalCents" INTEGER NOT NULL,
  "finalCents" INTEGER,
  "note" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OrderItem" (
  "id" UUID NOT NULL,
  "storeId" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "label" TEXT NOT NULL,
  "unitPriceCents" INTEGER NOT NULL,
  "quantity" INTEGER NOT NULL,
  "position" INTEGER NOT NULL,
  CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Order_storeId_id_key" ON "Order"("storeId", "id");
CREATE UNIQUE INDEX "Order_storeId_number_key" ON "Order"("storeId", "number");
CREATE INDEX "Order_storeId_status_createdAt_idx" ON "Order"("storeId", "status", "createdAt");
CREATE INDEX "Order_storeId_createdAt_idx" ON "Order"("storeId", "createdAt");
CREATE UNIQUE INDEX "OrderItem_orderId_position_key" ON "OrderItem"("orderId", "position");
CREATE INDEX "OrderItem_storeId_productId_idx" ON "OrderItem"("storeId", "productId");

ALTER TABLE "Order" ADD CONSTRAINT "Order_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Order" ADD CONSTRAINT "Order_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AnonymousSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_storeId_orderId_fkey" FOREIGN KEY ("storeId", "orderId") REFERENCES "Order"("storeId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_storeId_productId_fkey" FOREIGN KEY ("storeId", "productId") REFERENCES "Product"("storeId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MetricEvent" DROP CONSTRAINT "MetricEvent_type";
ALTER TABLE "MetricEvent" ADD CONSTRAINT "MetricEvent_type" CHECK (("type" IN ('STORE_VIEW', 'WHATSAPP_CLICK') AND "productId" IS NULL) OR ("type" = 'PRODUCT_VIEW' AND "productId" IS NOT NULL));
