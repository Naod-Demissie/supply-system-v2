# 03 — Data Model (changes to the copied pharmacy `schema.prisma`)

Conventions (unchanged): `cuid()` ids, `Decimal(14,2)` money, `Decimal(14,4)` unit costs, integer **base-unit** stock, UTC dates, `DocumentSequence` numbering, `@@index` on every foreign key and common filter. Write one migration per phase (`pnpm prisma migrate dev --name phaseN_...`). Names below are the target names; keep the pharmacy field style.

## 1. Global refactor
- `Branch` becomes `Warehouse` and gains `kind WarehouseKind @default(WAREHOUSE)` (`WAREHOUSE | VAN`) and `ownerUserId String? @unique` (set for VAN locations, one per sales rep, auto-created when a SALES user is created). `UserBranch` becomes `UserWarehouse`. Every `branchId` becomes `warehouseId`.
- UI warehouse switchers, transfers and purchasing destinations list **only `kind = WAREHOUSE`**. VAN locations appear only in van-stock, issue, return, field and sales screens.
- `Role`: `SYSTEM_ADMIN, ADMIN, ACCOUNTANT, STORE_KEEPER, SALES, CUSTOMER`. `User.locale` is `en | am`.
- `SYSTEM_ADMIN` and `ADMIN` are full-system administrators; only `SYSTEM_ADMIN` accounts are excluded from employee, attendance, leave, and payroll records and hidden from other roles' staff lists.
- `PaymentMethod`: `CASH, BANK_TRANSFER, CREDIT` for sales; supplier and customer payments use only `CASH, BANK_TRANSFER` (validate in Zod).
- Remove: `ProductType`, `MedicineDetails`, `DosageForm`, `Shift`, `Payment` (replaced by single method on `Sale`), prescription fields, `BranchUnitPrice`, `CreditAccount`, `CreditPayment` (replaced by `Customer` and `CustomerPayment`).

## 2. Catalog
```prisma
enum StorageCondition { AMBIENT COOL_DRY REFRIGERATED FROZEN }

model Category {            // keep hierarchy; remove `type`
  id String @id @default(cuid()); name String; nameAm String?; slug String @unique
  imageUrl String?; sortOrder Int @default(0); parentId String?; isActive Boolean @default(true)
  // relations as before
}

model Product {             // modified from pharmacy Product
  id String @id @default(cuid())
  name String; nameAm String?; slug String @unique
  brandName String?; sku String? @unique // legacy data only; not editable or seeded
  description String? @db.Text; descriptionAm String? @db.Text   // shown on storefront details page
  imageUrl String?; images ProductImage[]
  categoryId String?; size String?; variant String?; manufacturer String?; countryOfOrigin String?
  baseUnitName String
  trackExpiry Boolean @default(true); expiryAlertDays Int?
  storageCondition StorageCondition @default(AMBIENT); storageNotes String?
  vatApplicable Boolean @default(true)
  chargeDelivery Boolean @default(false)          // "include delivery fee" option
  deliveryFee Decimal? @db.Decimal(14,2)          // per ordered unit when chargeDelivery = true
  isPublished Boolean @default(false)             // visible on storefront
  isActive Boolean @default(true)
  // relations: units, warehouseProducts, stockBatches, movements, PO/GRN/sale/order/issue/return items
}
model ProductImage { id String @id @default(cuid()); productId String; url String; sortOrder Int @default(0) }
```
- `ProductUnit` stays (`name, factor, barcode, isBase, defaultPrice`). Every packaging unit can be sold and purchased. **`defaultPrice` is the single public price** per packaging unit (e.g. Bottle 1 = 1, Box of 12 = 12, Carton of 24 = 24). `PriceHistory` stays (drop `warehouseId`).
- `BranchProduct` becomes `WarehouseProduct { warehouseId, productId, reorderLevel, isListed }`.

## 3. Inventory
- `StockBatch` adds `manufactureDate DateTime?` (date only, UTC midnight). Unique key unchanged.
- `StockMovementType` adds `ISSUE_OUT, ISSUE_IN, RETURN_OUT, RETURN_IN` (keep OPENING, RECEIPT, SALE, ADJUSTMENT_IN/OUT, WRITE_OFF_EXPIRED/DAMAGED, COUNT_CORRECTION, TRANSFER_OUT/IN). `refType` additions: `ISSUE, RETURN, ORDER, SALE_VOID`.
- `StockTransfer`, `StockCount`: unchanged (warehouse-to-warehouse only; enforce `kind = WAREHOUSE` in the service).

## 4. Customers, routes, territories
```prisma
enum CustomerSource { ONLINE FIELD OFFICE }
enum BusinessType { RESTAURANT HOTEL CAFE CATERING SHOP INDIVIDUAL OTHER }

model Territory { id String @id @default(cuid()); name String @unique; routes Route[] }
model Route { id String @id @default(cuid()); territoryId String; name String; code String @unique; isActive Boolean @default(true) }
model SalesProfile { id String @id @default(cuid()); userId String @unique; routeId String?; commissionRate Decimal? @db.Decimal(5,2) }

model Customer {
  id String @id @default(cuid()); code String @unique          // CUS-000001
  businessName String; businessType BusinessType @default(RESTAURANT)
  contactPerson String; phone String; email String?; tin String?; tradeLicenseNo String?
  source CustomerSource; userId String? @unique                // set only for online customers (role CUSTOMER)
  routeId String?; createdById String?
  creditEnabled Boolean @default(false); creditLimit Decimal @default(0) @db.Decimal(14,2); creditTermsDays Int @default(0)
  balance Decimal @default(0) @db.Decimal(14,2)                // receivable, maintained transactionally
  isWithholdingAgent Boolean @default(false)                   // customer withholds tax when paying us
  lat Float?; lng Float?; notes String?; isActive Boolean @default(true)
}
model CustomerAddress {
  id String @id @default(cuid()); customerId String; label String; recipientName String; phone String
  region String; city String; subcity String?; woreda String?; streetAddress String
  lat Float?; lng Float?; isDefault Boolean @default(false)
}
```

## 5. Online orders, sales, collections
```prisma
enum OrderStatus { PENDING CONFIRMED DISPATCHED DELIVERED CANCELLED REJECTED }
enum SaleChannel { ONLINE FIELD OFFICE }
enum SaleStatus { COMPLETED VOIDED }
enum VerificationStatus { NOT_REQUIRED PENDING VERIFIED REJECTED }

model SalesOrder {
  id String @id @default(cuid()); number String @unique         // SO-2026-000001
  customerId String; addressSnapshot Json; status OrderStatus @default(PENDING)
  paymentMethod PaymentMethod                                   // CASH (on delivery) | BANK_TRANSFER
  paymentProofUrl String?; paymentVerification VerificationStatus @default(NOT_REQUIRED)
  paymentVerifiedById String?; paymentVerifiedAt DateTime?
  subtotal Decimal; vatAmount Decimal; deliveryFee Decimal @default(0); total Decimal @db.Decimal(14,2)
  customerNote String?; internalNote String?; requestedDeliveryDate DateTime?
  warehouseId String?; confirmedById String?; confirmedAt DateTime?
  dispatchedById String?; dispatchedAt DateTime?; deliveredById String?; deliveredAt DateTime?
  deliveryPersonName String?; cancelReason String?; saleId String? @unique
  items SalesOrderItem[]; createdAt DateTime @default(now()); updatedAt DateTime @updatedAt
}
model SalesOrderItem {
  id String @id @default(cuid()); orderId String; productId String; productUnitId String
  quantity Int; confirmedQuantity Int?; unitPrice Decimal; vatAmount Decimal; deliveryFee Decimal @default(0); lineTotal Decimal
}

model Sale {                       // invoice, all channels (modified from pharmacy Sale)
  id String @id @default(cuid()); warehouseId String          // location stock was deducted from (VAN or WAREHOUSE)
  number String; customerId String; channel SaleChannel
  soldById String; salesOrderId String? @unique; visitId String?; fieldDayId String?
  soldAt DateTime @default(now()); subtotal Decimal; vatAmount Decimal; deliveryFee Decimal @default(0); total Decimal
  paymentMethod PaymentMethod; amountPaid Decimal; amountDue Decimal @default(0); dueDate DateTime?
  bankAccountId String?; reference String?; proofUrl String? @db.Text
  verification VerificationStatus @default(NOT_REQUIRED); verifiedById String?; verifiedAt DateTime?
  fiscalReceiptNumber String?; status SaleStatus @default(COMPLETED)
  voidReason String?; voidedById String?; voidedAt DateTime?
  idempotencyKey String @unique; notes String?
  items SaleItem[]; allocations CustomerPaymentAllocation[]
  @@unique([warehouseId, number])
}
// SaleItem unchanged (productId, batchId, productUnitId, quantity, baseQuantity, unitPrice, vatAmount, lineTotal, unitCostSnapshot)

model CustomerPayment {            // collection on account
  id String @id @default(cuid()); number String @unique       // RCT-...
  customerId String; amount Decimal @db.Decimal(14,2); method PaymentMethod
  bankAccountId String?; reference String?; proofUrl String? @db.Text
  withholdingAmount Decimal @default(0); withholdingCertNo String?
  verification VerificationStatus @default(NOT_REQUIRED); verifiedById String?; verifiedAt DateTime?
  receivedById String; receivedAt DateTime @default(now()); notes String?
  allocations CustomerPaymentAllocation[]
}
model CustomerPaymentAllocation { id String @id @default(cuid()); paymentId String; saleId String; amount Decimal @db.Decimal(14,2) }

model CashRemittance {             // deposit of collected cash to a company bank account
  id String @id @default(cuid()); number String @unique       // DEP-...
  submittedById String; bankAccountId String; amount Decimal @db.Decimal(14,2)
  depositSlipUrl String? @db.Text; reference String?; depositedAt DateTime
  status VerificationStatus @default(PENDING); verifiedById String?; verifiedAt DateTime?; rejectReason String?
  fieldDayId String?; notes String?
}
```

## 6. Field work
```prisma
enum FieldDayStatus { ACTIVE CLOSED }
enum VisitOutcome { SALE NO_SALE FOLLOW_UP CLOSED_PREMISES }

model FieldDay { id String @id @default(cuid()); userId String; date DateTime @db.Date
  checkInAt DateTime; checkInLat Float?; checkInLng Float?; checkOutAt DateTime?; checkOutLat Float?; checkOutLng Float?
  status FieldDayStatus @default(ACTIVE); distanceMeters Int @default(0); lastPingAt DateTime?
  @@unique([userId, date]) }
model LocationPing { id BigInt @id @default(autoincrement()); fieldDayId String; userId String
  lat Float; lng Float; accuracy Float?; speed Float?; heading Float?; recordedAt DateTime
  @@index([userId, recordedAt]) @@index([fieldDayId, recordedAt]) }
model Visit { id String @id @default(cuid()); fieldDayId String; userId String; customerId String
  checkInAt DateTime @default(now()); checkOutAt DateTime?; lat Float?; lng Float?
  outcome VisitOutcome?; notes String?; photoUrl String?; saleId String? }
```

## 7. Warehouse to van workflow
```prisma
enum IssueStatus { PENDING_RECEIPT RECEIVED DISCREPANCY RESOLVED CANCELLED }
enum RequestStatus { PENDING CONVERTED REJECTED }
enum ReturnStatus { SUBMITTED COUNTED DISCREPANCY COMPLETED CANCELLED }
enum ReturnCondition { GOOD DAMAGED EXPIRED }
enum DayCloseStatus { OPEN SUBMITTED APPROVED }

model StockRequest { id String @id @default(cuid()); number String @unique; salesUserId String; status RequestStatus @default(PENDING)
  notes String?; issueId String? @unique; items StockRequestItem[] }   // item: productId, productUnitId, quantity

model StockIssue {
  id String @id @default(cuid()); number String @unique                 // ISS-...
  warehouseId String; vanWarehouseId String; salesUserId String; status IssueStatus @default(PENDING_RECEIPT)
  createdById String; approvedById String; approvedAt DateTime          // store keeper dispatch (stock leaves warehouse)
  receivedById String?; receivedAt DateTime?                            // rep confirmation
  resolvedById String?; resolvedAt DateTime?; resolutionNote String?; notes String?
  items StockIssueItem[]
}
model StockIssueItem { id String @id @default(cuid()); issueId String; productId String; batchId String
  quantity Int; receivedQty Int?; unitCost Decimal @db.Decimal(14,4)
  resolution String? /* RETURNED_TO_WAREHOUSE | WRITTEN_OFF | ACCEPTED */ }

model StockReturn {
  id String @id @default(cuid()); number String @unique                 // RET-...
  vanWarehouseId String; warehouseId String; salesUserId String; fieldDayId String?
  status ReturnStatus @default(SUBMITTED); submittedAt DateTime @default(now())       // rep approval 1
  countedById String?; countedAt DateTime?                                            // store keeper approval 2
  acknowledgedAt DateTime?; completedAt DateTime?; notes String?
  items StockReturnItem[]
}
model StockReturnItem { id String @id @default(cuid()); returnId String; productId String; batchId String
  declaredQty Int; goodQty Int?; damagedQty Int?; expiredQty Int?; unitCost Decimal @db.Decimal(14,4) }

model DiscrepancyRecord { id String @id @default(cuid()); type String /* ISSUE_SHORT|ISSUE_OVER|RETURN_SHORT|DAY_CASH|DAY_STOCK */
  salesUserId String?; refType String; refId String; productId String?; quantity Int?; amount Decimal? @db.Decimal(14,2)
  note String?; recordedById String; createdAt DateTime @default(now()) }   // recorded only; no pay deduction

model DayClose { id String @id @default(cuid()); fieldDayId String @unique; userId String; date DateTime @db.Date
  cashSales Decimal; bankSales Decimal; creditSales Decimal; cashCollections Decimal
  expectedCash Decimal; remittedCash Decimal; cashVariance Decimal; stockSummary Json   // per product: issued, sold, returned, written off, on hand
  status DayCloseStatus @default(OPEN); submittedAt DateTime?; approvedById String?; approvedAt DateTime?; notes String? }
```

## 8. Purchasing, expenses (extensions)
- `Supplier` adds `bankName, bankAccountName, bankAccountNumber, isWithholdingExempt Boolean @default(false)`.
- `PurchaseOrder.warehouseId` = destination warehouse. Statuses unchanged (`DRAFT, SENT, PARTIALLY_RECEIVED, RECEIVED, CANCELLED`).
- `SupplierInvoice` adds `vatAmount Decimal`, `withholdingAmount Decimal @default(0)`. `SupplierPayment` adds `bankAccountId String?`, `withholdingAmount Decimal @default(0)`.
- `Expense` adds `paidFromBankAccountId String?`, `vatAmount Decimal @default(0)`, `attachmentUrl String?`, `supplierId String?`. `ExpenseType` adds `accountId String?` (GL expense account).

## 9. Accounting (see 06 for rules)
```prisma
enum AccountType { ASSET LIABILITY EQUITY REVENUE COGS EXPENSE }
model Account { id String @id @default(cuid()); code String @unique; name String; nameAm String?; type AccountType
  systemKey String? @unique; parentId String?; isSystem Boolean @default(false); isActive Boolean @default(true) }
model FiscalYear { id String @id @default(cuid()); name String @unique; startDate DateTime @db.Date; endDate DateTime @db.Date; status String @default("OPEN"); periods AccountingPeriod[] }
model AccountingPeriod { id String @id @default(cuid()); fiscalYearId String; name String; startDate DateTime @db.Date; endDate DateTime @db.Date; isLocked Boolean @default(false) }
model JournalEntry { id String @id @default(cuid()); number String @unique; date DateTime @db.Date; memo String?
  sourceType String; sourceId String?; reversalOfId String?; createdById String; createdAt DateTime @default(now()); lines JournalLine[]
  @@index([sourceType, sourceId]) @@index([date]) }
model JournalLine { id String @id @default(cuid()); entryId String; accountId String; debit Decimal @default(0) @db.Decimal(14,2); credit Decimal @default(0) @db.Decimal(14,2)
  customerId String?; supplierId String?; description String? }
enum BankAccountType { BANK PETTY_CASH }
model BankAccount { id String @id @default(cuid()); name String; bankName String?; accountNumber String?; type BankAccountType @default(BANK)
  glAccountId String; openingBalance Decimal @default(0) @db.Decimal(14,2); showOnStorefront Boolean @default(false); isActive Boolean @default(true) }
model BankTransaction { id String @id @default(cuid()); bankAccountId String; date DateTime @db.Date
  type String /* DEPOSIT|WITHDRAWAL|TRANSFER_IN|TRANSFER_OUT|FEE|CUSTOMER_PAYMENT|SUPPLIER_PAYMENT|EXPENSE|OTHER */
  amount Decimal @db.Decimal(14,2) /* signed: + in, - out */; reference String?; description String?
  sourceType String?; sourceId String?; journalEntryId String?; reconciled Boolean @default(false); reconciliationId String? }
model BankReconciliation { id String @id @default(cuid()); bankAccountId String; statementDate DateTime @db.Date
  statementEndingBalance Decimal; bookBalance Decimal; difference Decimal; status String @default("DRAFT"); completedById String?; completedAt DateTime? }
model WithholdingRecord { id String @id @default(cuid()); direction String /* SUPPLIER (we withheld) | CUSTOMER (withheld from us) */
  customerId String?; supplierId String?; baseAmount Decimal; rate Decimal @db.Decimal(5,2); amount Decimal; certificateNo String?
  date DateTime @db.Date; sourceType String; sourceId String; remitted Boolean @default(false); remittedAt DateTime?; remitReference String? }
model BadDebtWriteOff { id String @id @default(cuid()); customerId String; saleId String?; amount Decimal; reason String; approvedById String; createdAt DateTime @default(now()) }
```

## 10. HR and payroll (extensions)
- `Employee.warehouseId` = home warehouse (optional for HQ staff). Sales reps are employees linked by `SalesProfile.userId`.
- `SalarySlip` adds `commission Decimal @default(0)`, `incomeTax Decimal @default(0)`, `pensionEmployee Decimal @default(0)`, `pensionEmployer Decimal @default(0)`.
- `TaxBracket { id, minAmount Decimal, maxAmount Decimal?, rate Decimal(5,2), deduction Decimal }` (editable in Settings; seeded in Phase 8).

## 11. Settings (singleton extensions)
Brand/contact for storefront; `vatRate`, `pricesIncludeVat` (default false for B2B); `minOrderAmount`; `storefrontEnabled`; `blockNearExpiryDays Int?`; `blockSaleOnOverdue Boolean`, `overdueGraceDays Int`; `creditReminderEmails Boolean`; withholding: `isWithholdingAgent`, `withholdingRateGoods` (2.00), `withholdingThreshold` (10000), `withholdingRateNoTin` (30.00); `pensionEmployeeRate` (7), `pensionEmployerRate` (11), `pensionDeductibleFromTax Boolean @default(false)`; commission: `commissionEnabled`, `commissionBasis` (`SALES` | `COLLECTIONS`), `commissionRate`; tracking: `pingIntervalSeconds` (default 20), `staleAfterSeconds` (120), `retentionDays` (90), `autoCheckoutTime` ("23:30"); fiscal: `fiscalYearStartEthMonth` (11 = Hamle), `fiscalYearStartEthDay` (1); `weeklyOffDays`, `absentDaysAffectPay`; `bankAccounts` text column removed (replaced by `BankAccount`).
