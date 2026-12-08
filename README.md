# Addis Supply — Food Supplier Distribution System (Ethiopia)

Production-grade Ethiopian wholesale and retail food supplier distribution platform. Features a multi-role web platform serving B2B restaurant clients, warehouse logistics, van field sales fleets, and accounting back-office operations.

Built with **Next.js 16 (App Router)**, **Prisma 7**, **PostgreSQL (Neon)**, **Better Auth**, **`next-intl` (English & Amharic)**, **Leaflet GPS tracking**, and **shadcn/ui**.

---

## 🏢 Platform Surfaces

1. **Storefront (`/[locale]/(store)`)**:
   - B2B customer registration, product catalog with packaging tiers (single units, bundles, cartons, bags).
   - Cart drawer with live delivery fee computation and minimum order threshold enforcement.
   - Dual checkout: Cash on Delivery (COD) and Commercial Bank of Ethiopia (CBE) / Telebirr bank transfer with payment proof receipt upload.
   - Customer account portal: saved branches/addresses, order history timeline, re-ordering, invoices.

2. **Back-Office Management Dashboard (`/[locale]/(app)`)**:
   - **Catalog & Pricing**: Categories, products, multi-level unit definitions with packaging multipliers, wholesale price tiers, barcode label generation.
   - **Warehouse & Inventory**: Multi-warehouse stock tracking, FEFO batch allocation, goods receipt notes (GRN), cycle counts, adjustments, damaged goods write-offs, inter-warehouse transfers.
   - **Van Fleet Stock**: Warehouse-to-van issues, rep short-receipts, discrepancy resolution, van return counts (good/damaged/expired), and custody reconciliation.
   - **Order Processing**: Confirmation with per-line stock allocation, batch dispatch with delivery notes and invoices, driver delivery tracking, and cancellations.
   - **Purchasing**: Suppliers directory, purchase orders (PO), goods receipt batches (mfg & exp date tracking), supplier invoices (VAT + Withholding), AP aging.
   - **Field Fleet & GPS Tracking**: Real-time rep map with status indicators, breadcrumb trail route playback, stop durations, and battery/speed telematics.
   - **Accounting & Finance**: Dual-entry general ledger, chart of accounts, bank reconciliations with 0-difference balancing, locked accounting periods, AR aging, customer credit limits, bad-debt write-offs, tax ledgers (VAT & Withholding).
   - **HR & Ethiopian Payroll**: Staff attendance, leave approvals, 7-bracket Ethiopian income tax calculation, pension deductions (7% employee, 11% employer), sales commission calculation, and PDF payslips in English and Amharic.

3. **Sales Dashboard & Field Workflows (`/[locale]/dashboard`, `sales/*`)**:
   - SALES users share the standard staff dashboard shell and responsive application routes.
   - Check-in/out, GPS tracking, daily metrics, visits, and pending work are available on `/dashboard`.
   - Van stock, issues/returns, route customers/visits, van sales, collections, remittances, and day close use standard `/sales/*` routes.
   - The separate Field PWA, manifest, service worker, install prompt, and PWA assets have been removed.

---

## 👥 Demo Accounts & Credentials

All default seed accounts use the password: `Password123!`

| Role | Email | Access Scope |
| :--- | :--- | :--- |
| **`SYSTEM_ADMIN`** | `superadmin@supply.et` | Full system CRUD and unrestricted access across all modules, settings, warehouses, and ledgers |
| **`ADMIN`** | `admin@supply.et` | Full system CRUD except access to the protected System Admin account |
| **`ACCOUNTANT`** | `accountant@supply.et` | Financial ledgers, invoices, remittances, bank reconciliation, tax, and payroll |
| **`STORE_KEEPER`** | `storekeeper@supply.et` | Warehouse inventory, FEFO dispatches, goods receipts, stock counts, and van issues/returns |
| **`SALES`** | `sales@supply.et` | Standard dashboard, own van stock/sales, route visits, collections, remittances, day close, and own leave |
| **`CUSTOMER`** | `customer@supply.et` | Storefront account (`/account`), ordering, checkout, and shipment tracking |

---

## 🇪🇹 Ethiopian Business & Localization Rules

- **Currency**: ETB only (`Prisma.Decimal(14,2)` precision). No floating point arithmetic for monetary totals.
- **Value Added Tax (VAT)**: 15% standard rate computed across applicable catalog lines.
- **Withholding Tax**:
  - 2% withholding on purchases from licensed commercial suppliers.
  - 30% withholding on payments to unlicensed vendors.
- **Dual Calendar**: Seamless Ethiopian Calendar (13 months with Pagume leap year rules) and Gregorian calendar toggle stored per user preference.
- **Bilingual Interface**: 100% string coverage across English (`en`) and Amharic (`am`). Zero hardcoded English strings.
- **Phone Validation**: Normalization of Ethiopian numbers (`09...`, `07...`, `+2519...`, `+2517...`).
- **TIN Validation**: Strict 10-digit Tax Identification Number verification.

---

## 🛠️ Verification & Test Commands

```bash
# 1. Typecheck and linting
pnpm tsc --noEmit
pnpm lint

# 2. Unit and business rules suite (160+ tests)
pnpm test

# 3. Data integrity & accounting invariants (12 machine-checked invariants)
pnpm test:invariants

# 4. Role-Based Access Control wall verification
npx playwright test e2e/rbac.spec.ts

# 5. Multi-role end-to-end business scenarios
npx playwright test e2e/flows/scenarios.spec.ts

# 6. Full 113-route UI crawl and responsive viewport matrix
npx playwright test e2e/page-matrix.spec.ts

# 7. Production Next.js build
pnpm build
```
