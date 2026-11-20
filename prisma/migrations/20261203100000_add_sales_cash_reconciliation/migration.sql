CREATE TABLE "SalesCashReconciliation" (
    "id" TEXT NOT NULL,
    "salesRepId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "warehouseId" TEXT,
    "date" DATE NOT NULL,
    "cashCollected" DECIMAL(14,2) NOT NULL,
    "bankTransfers" JSONB NOT NULL,
    "creditCollected" DECIMAL(14,2) NOT NULL,
    "totalSales" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalesCashReconciliation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SalesCashReconciliation_salesRepId_date_key"
    ON "SalesCashReconciliation"("salesRepId", "date");
CREATE INDEX "SalesCashReconciliation_createdById_idx"
    ON "SalesCashReconciliation"("createdById");
CREATE INDEX "SalesCashReconciliation_warehouseId_date_idx"
    ON "SalesCashReconciliation"("warehouseId", "date");

ALTER TABLE "SalesCashReconciliation"
    ADD CONSTRAINT "SalesCashReconciliation_salesRepId_fkey"
    FOREIGN KEY ("salesRepId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SalesCashReconciliation"
    ADD CONSTRAINT "SalesCashReconciliation_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;