# Reuse & Copy Manifest

Generated in Phase 0 from the real `pharmacy-system` tree (`commit 191dffe`).

| path | action (KEEP / MODIFY / DELETE / NEW) | notes |
|---|---|---|
| `messages/en.json` | MODIFY | Remove pharmacy/shift/telebirr/branch terms, add food supplier/warehouse/storefront/field/accounting strings |
| `messages/am.json` | MODIFY | Remove pharmacy/shift/telebirr/branch terms, add Amharic translations matching `en.json` keys |
| `messages/om.json` | DELETE | Afaan Oromo out of scope |
| `prisma/schema.prisma` | MODIFY | Refactor Branch->Warehouse, new Roles, drop pharmacy/shift models, add storefront/orders/van/field/GPS/accounting models |
| `prisma/seed.ts` | MODIFY | Replace pharmacy seed with Ethiopian food supplier seed (Phase 8) |
| `prisma/seed-demo-live.ts` | NEW | Live GPS ping simulation script for `/tracking` demo (Phase 8) |
| `prisma/data/efda-approved-medicines.json` | DELETE | Pharmacy EFDA data out of scope |
| `prisma/cleanup-catalog-phase1.ts` | DELETE | Pharmacy-specific migration cleanup |
| `prisma/seed-staff-attendance.ts`, `prisma/staff-attendance-seed-data.ts` | DELETE | Replaced by unified Phase 8 seed |
| `public/audit-screenshots/**`, `public/pill.webp`, `public/banner-image.webp`, `public/assets/telebirr.svg` | DELETE | Pharmacy screenshots/imagery/Telebirr out of scope |
| `public/fonts/NotoSansEthiopic-*.ttf` | KEEP | Used for Amharic PDF rendering |
| `public/assets/*.svg`, `public/assets/*.png` (Ethiopian banks, cash) | KEEP | Bank logos for storefront/accounting |
| `public/manifest.webmanifest`, `public/sw.js`, `public/icons/icon-192.png`, `public/icons/icon-512.png` | DELETE | Standalone Field PWA assets removed; Sales uses the standard staff app shell |
| `src/config/brand.ts` | NEW | Centralized brand identity, contact info, palette tokens (Phase 1) |
| `src/app/globals.css` | MODIFY | Warm food-industry palette tokens (tomato red, deep green, amber, warm neutral) |
| `src/app/[locale]/layout.tsx` | MODIFY | Update metadata, Noto Sans + Noto Sans Ethiopic fonts, en/am only |
| `src/app/[locale]/page.tsx` | MODIFY | Replace pharmacy landing with Storefront home `(store)` (Phase 3) |
| `src/app/[locale]/(store)/**` | NEW | Public storefront (`/`, `/shop`, `/shop/[slug]`, `/login`, `/register`, `/account/**`, `/checkout`) (Phase 3) |
| `src/app/[locale]/(auth)/**` | MODIFY | Keep staff auth (`/sign-in`, `/accept-invite`, `/forgot-password`, `/reset-password`), update roles & branding |
| `src/app/[locale]/setup/page.tsx` | MODIFY | First-run setup creates `SYSTEM_ADMIN`, company settings, first `WAREHOUSE` |
| `src/app/[locale]/(app)/layout.tsx` | MODIFY | Hard-block `CUSTOMER` role (redirect to `/account`), warehouse switcher (`WAREHOUSE` only), role-filtered sidebar |
| `src/app/[locale]/(app)/branches/**` | MODIFY | Rename route to `warehouses/**`, filter `kind=WAREHOUSE` in UI |
| `src/app/[locale]/(app)/catalog/**` | MODIFY | Rename route to `products/**`; delete `dosage-forms/page.tsx`; add description, images, storage, delivery fee, published |
| `src/app/[locale]/(app)/credit-accounts/**` | MODIFY | Rename route to `customers/**`; full customer CRM, addresses, credit settings, ledger, statements, collections, bad-debt write-off (Phase 3) |
| `src/app/[locale]/(app)/dashboard/page.tsx` | MODIFY | Role-aware dashboards for `SYSTEM_ADMIN`, `ADMIN`, `ACCOUNTANT`, `STORE_KEEPER`, `SALES` (Phase 7) |
| `src/app/[locale]/(app)/inventory/**` | MODIFY | Rename branch->warehouse; add manufacture date, storage condition, `issues/`, `requests/`, `returns/`, `van-stock/` (Phases 2 & 4) |
| `src/app/[locale]/(app)/orders/**` | NEW | Online orders back-office list & detail workflow (Phase 3) |
| `src/app/[locale]/(app)/pos/**` | DELETE | Thermal POS & shift gate out of scope (sale logic adapted for `/sales/van-sale` and `/sales/new`) |
| `src/app/[locale]/(app)/purchasing/**` | MODIFY | Keep suppliers, POs, GRNs, invoices, payables; add VAT, withholding, bank account, manufacture date (Phase 2 & 6) |
| `src/app/[locale]/(app)/sales/**` | MODIFY | All-channel sales list/detail, field van workflows, `/sales/new` (office), collections, remittances, day close, leave, and profile in the standard shell (Phases 4 & 5) |
| `src/app/[locale]/(app)/expenses/page.tsx` | MODIFY | Add paid-from bank/petty cash, VAT input, attachment, GL account (Phase 6) |
| `src/app/[locale]/(app)/accounting/**` | NEW | Overview, bank & petty cash, bank reconciliation, AR/AP, remittances, VAT/withholding, ledger/journal, P&L/cashbook, fiscal years (Phase 6) |
| `src/app/[locale]/(app)/staff/**` | MODIFY | Keep staff, attendance, leave, payroll; add commission, income tax brackets, pension, `SalesProfile` (Phases 1 & 6) |
| `src/app/[locale]/(app)/reports/**` | MODIFY | Extend report framework to all 22 report types in spec 07 (Phase 7) |
| `src/app/[locale]/(app)/tracking/**` | NEW | Live OpenStreetMap rep map & route playback (Phase 5) |
| `src/app/[locale]/(app)/settings/page.tsx` | MODIFY | 13 settings tabs per spec 07 (Phase 7) |
| `src/app/[locale]/(app)/profile/page.tsx` | KEEP | Staff profile |
| `src/app/[locale]/field/**` | DELETE | Old Field PWA routes migrated to `/dashboard` and `/sales/*` |
| `src/app/api/auth/[...all]/route.ts` | KEEP | Better Auth handler |
| `src/app/api/cron/*` | MODIFY | Keep `daily-summary`, `expiry-alerts`, `low-stock`; add `overdue-receivables`, `tracking-cleanup` (Phase 7) |
| `src/app/api/export/[type]/route.tsx` | MODIFY | Excel/PDF exports for all report types & statements (Phase 7) |
| `src/app/api/purchasing/orders/[id]/pdf/route.ts`, `src/app/api/sales/[id]/pdf/route.ts`, `src/app/api/staff/[id]/payslip/route.tsx` | MODIFY | Update branding, warehouse terms, new fields; add PDFs for Delivery Note, Receipt, Issue, Return, Transfer Waybill, Remittance |
| `src/app/api/tracking/*` | NEW | `POST /api/tracking/ping`, `GET /api/tracking/live`, `GET /api/tracking/route` (Phase 5) |
| `src/app/api/upload/route.ts` | NEW | Vercel Blob upload endpoint for product images, payment proofs, deposit slips, visit photos (Phase 2/3) |
| `src/components/catalog/DosageFormManager.tsx`, `MedicineDetailsSection.tsx`, `ProductTypePicker.tsx` | DELETE | Pharmacy-specific product components |
| `src/components/pos/OpenShiftDialog.tsx`, `CloseShiftDialog.tsx`, `ShiftReportDialog.tsx`, `ShiftSummaryView.tsx`, `ThermalReceiptView.tsx` | DELETE | Shift & thermal POS out of scope |
| `src/components/landing/PharmacyHeroImage.tsx` | DELETE | Replaced by storefront hero |
| `src/components/layout/**`, `src/components/shared/**`, `src/components/ui/**` | KEEP / MODIFY | Reuse UI primitives, tables, dual calendars, filters; rename `BranchSwitcher` -> `WarehouseSwitcher` |
| `src/lib/pos/offline-catalog.ts` | DELETE | Offline mode out of scope |
| `src/lib/rbac/permissions.ts`, `src/lib/rbac/guards.ts` | MODIFY | New roles (`SYSTEM_ADMIN`, `ADMIN`, `ACCOUNTANT`, `STORE_KEEPER`, `SALES`, `CUSTOMER`) & permission matrix |
| `src/lib/stock/fefo.ts`, `src/lib/money.ts`, `src/lib/sequences.ts`, `src/lib/calendar/**`, `src/lib/auth/**` | KEEP / MODIFY | Core domain utilities; extend FEFO for `blockNearExpiryDays` & `Warehouse(WAREHOUSE|VAN)` |
| `src/server/services/*` | NEW | Pure business logic services (stock movement, FEFO, order totals, sales, issue/return, journal posting, payroll, tracking) |
| `src/features/**` | MODIFY / NEW | Adapt existing features (branches->warehouses, catalog->products, credit->customers, inventory, purchasing, staff, reports, settings); add orders, storefront, field, accounting, tracking |
| `src/proxy.ts` | MODIFY | Locale routing `['en', 'am']` and role-based route protection |
| `scripts/audit_*.mjs`, `scripts/e2e_daily_workflow.mjs` | DELETE | Pharmacy audit scripts |
| `tests/*.test.ts`, `e2e/*.spec.ts` | MODIFY / NEW | Adapt core unit tests and add full Phase 8 Vitest + Playwright suite |
