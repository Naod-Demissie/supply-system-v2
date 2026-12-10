-- AlterEnum
ALTER TYPE "SaleStatus" ADD VALUE 'PENDING';

-- AlterTable
ALTER TABLE "SalesOrder" ADD COLUMN     "assignedSalesUserId" TEXT;

-- AddForeignKey
ALTER TABLE "SalesOrder" ADD CONSTRAINT "SalesOrder_assignedSalesUserId_fkey" FOREIGN KEY ("assignedSalesUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
