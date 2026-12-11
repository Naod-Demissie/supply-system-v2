-- CreateEnum
CREATE TYPE "SalesReconciliationStatus" AS ENUM ('OPEN', 'RECONCILED');

-- CreateEnum
CREATE TYPE "DailySalesSummaryStatus" AS ENUM ('OPEN', 'CLOSED');

-- AlterTable
ALTER TABLE "SalesCashReconciliation"
ADD COLUMN "status" "SalesReconciliationStatus" NOT NULL DEFAULT 'OPEN',
ADD COLUMN "countedCash" DECIMAL(14,2),
ADD COLUMN "variance" DECIMAL(14,2),
ADD COLUMN "docRefNo" TEXT,
ADD COLUMN "machineNo" TEXT,
ADD COLUMN "storeKeeperId" TEXT,
ADD COLUMN "notes" TEXT,
ADD COLUMN "reconciledById" TEXT,
ADD COLUMN "reconciledAt" TIMESTAMP(3),
ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "SalesCashReconciliation_status_idx" ON "SalesCashReconciliation"("status");

-- AddForeignKey
ALTER TABLE "SalesCashReconciliation" ADD CONSTRAINT "SalesCashReconciliation_reconciledById_fkey" FOREIGN KEY ("reconciledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesCashReconciliation" ADD CONSTRAINT "SalesCashReconciliation_storeKeeperId_fkey" FOREIGN KEY ("storeKeeperId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "DailySalesSummary" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "warehouseId" TEXT,
    "warehouseKey" TEXT NOT NULL DEFAULT 'ALL',
    "invoiceCount" INTEGER NOT NULL DEFAULT 0,
    "cashTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "bankTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "creditTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalSales" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "countedCashTotal" DECIMAL(14,2),
    "varianceTotal" DECIMAL(14,2),
    "status" "DailySalesSummaryStatus" NOT NULL DEFAULT 'OPEN',
    "closedById" TEXT,
    "closedAt" TIMESTAMP(3),
    "reopenedById" TEXT,
    "reopenedAt" TIMESTAMP(3),
    "reopenReason" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailySalesSummary_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DailySalesSummary_date_warehouseKey_key" ON "DailySalesSummary"("date", "warehouseKey");

-- CreateIndex
CREATE INDEX "DailySalesSummary_warehouseId_date_idx" ON "DailySalesSummary"("warehouseId", "date");

-- CreateIndex
CREATE INDEX "DailySalesSummary_status_idx" ON "DailySalesSummary"("status");

-- AddForeignKey
ALTER TABLE "DailySalesSummary" ADD CONSTRAINT "DailySalesSummary_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailySalesSummary" ADD CONSTRAINT "DailySalesSummary_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailySalesSummary" ADD CONSTRAINT "DailySalesSummary_reopenedById_fkey" FOREIGN KEY ("reopenedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
