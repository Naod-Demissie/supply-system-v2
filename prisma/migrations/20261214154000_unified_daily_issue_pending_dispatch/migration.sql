-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'PENDING_DISPATCH';

-- DropForeignKey
ALTER TABLE "StockIssue" DROP CONSTRAINT IF EXISTS "StockIssue_salesOrderId_fkey";

-- DropIndex
DROP INDEX IF EXISTS "StockIssue_salesOrderId_key";

-- AlterTable
ALTER TABLE "SalesOrder" ADD COLUMN "stockIssueId" TEXT,
ADD COLUMN "stockIssueReloadNumber" INTEGER;

-- Backfill existing StockIssue.salesOrderId links onto SalesOrder.stockIssueId
UPDATE "SalesOrder" so
SET "stockIssueId" = si."id",
    "stockIssueReloadNumber" = 0
FROM "StockIssue" si
WHERE si."salesOrderId" = so."id";

-- AlterTable
ALTER TABLE "StockIssue" DROP COLUMN IF EXISTS "salesOrderId";

-- CreateIndex
CREATE INDEX "SalesOrder_stockIssueId_idx" ON "SalesOrder"("stockIssueId");

-- AddForeignKey
ALTER TABLE "SalesOrder" ADD CONSTRAINT "SalesOrder_stockIssueId_fkey" FOREIGN KEY ("stockIssueId") REFERENCES "StockIssue"("id") ON DELETE SET NULL ON UPDATE CASCADE;
