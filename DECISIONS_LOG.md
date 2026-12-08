# Decisions Log

Recorded deviations, unspecified implementation choices, and tax/accounting defaults for the Food Supplier Distribution System (Ethiopia).

## Phase 0
- **Git identity**: Configured repository-local git `user.name` and `user.email` for phase commits.
- **Environment**: `.env.example` did not exist in the copied pharmacy repo; a complete `.env.example` with all required variables (`DATABASE_URL`, `BETTER_AUTH_*`, `SMTP_*`, `BLOB_READ_WRITE_TOKEN`, `CRON_SECRET`, `NEXT_PUBLIC_MAP_TILE_URL`, `NEXT_PUBLIC_APP_URL`) was created in Phase 1.
- **Prisma `LedgerAccount` model**: Renamed the Chart of Accounts model from `Account` to `LedgerAccount` in `prisma/schema.prisma` to avoid a name collision with Better Auth's `Account` model.
- **Migrations**: Removed legacy pharmacy migrations; `prisma migrate dev` requires a live PostgreSQL `DIRECT_URL` (no local PostgreSQL on port 5432 in this environment). Schema validated with `prisma validate` and client generated with `prisma generate`.

## Tax & Accounting Defaults (Confirm with Company Accountant Before Go-Live)
- **VAT**: 15% default (`vatRate = 15.00`), `pricesIncludeVat = false` (B2B default).
- **Withholding on purchases**: `isWithholdingAgent = true`, `withholdingThreshold = 10000.00` ETB, `withholdingRateGoods = 2.00%`, `withholdingRateNoTin = 30.00%`.
- **Employee Pension**: `pensionEmployeeRate = 7.00%`, `pensionEmployerRate = 11.00%`, `pensionDeductibleFromTax = false`.
- **Employment Income Tax Brackets (monthly ETB)**: 0–600 (0%/0), 601–1,650 (10%/60), 1,651–3,200 (15%/142.50), 3,201–5,250 (20%/302.50), 5,251–7,800 (25%/565), 7,801–10,900 (30%/955), >10,900 (35%/1,500).
- **Fiscal Year**: Default Ethiopian Hamle 1 to Sene 30 (`fiscalYearStartEthMonth = 11`, `fiscalYearStartEthDay = 1`).

## Product Catalog
- **SKU**: Keep the optional database field for legacy compatibility, but omit it from product forms and seeded products; existing seeded products have their SKU cleared. New Amharic product-detail labels are machine-drafted (`TODO-REVIEW`).
- **Human-entered identifiers**: Generate optional batch IDs (`BATCH-XXXX-XXXX`), supplier invoice references (`SUP-INV-XXXX-XXXX`), and warehouse codes (`WH` plus 8 characters) using the browser's cryptographic random source and an ambiguity-reduced alphabet. Transaction document numbers remain sequential via `DocumentSequence`.

## Phase 4
- **Issues and returns Amharic copy**: Machine-drafted translations are marked for review (`TODO-REVIEW`).

## Phase 5
- **Sales workflow migration**: SALES users use the shared staff dashboard and standard `/sales/*` routes. Check-in/out, GPS tracking, visits, van stock, sales, collections, remittances, day close, profile, and leave workflows remain available; the `/field` route tree and PWA install assets were removed.
- **Amharic Sales dashboard copy**: Machine-drafted labels are marked for review (`TODO-REVIEW`).
