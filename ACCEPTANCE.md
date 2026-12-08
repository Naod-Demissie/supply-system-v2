# Acceptance Checklist & Verification Summary

## Implemented Modules (Phases 0–8)
- **Phase 0**: Project bootstrap, `REUSE_MANIFEST.md`, `DECISIONS_LOG.md`, dependency install (`browser-image-compression`, `leaflet`, `react-leaflet`, `@types/leaflet`).
- **Phase 1**: Full Prisma schema (`prisma/schema.prisma`), warm food palette & typography (`Noto_Sans` + `Noto_Sans_Ethiopic`), `en`/`am` localization, RBAC permissions & route guards (`SYSTEM_ADMIN`, `ADMIN`, `ACCOUNTANT`, `STORE_KEEPER`, `SALES`, `CUSTOMER`).
- **Phase 2**: Food product catalog (`Product`, `ProductUnit`, `ProductImage`, storage conditions, delivery fee flags), FEFO allocation & `applyStockMovement`, Warehouse transfers, Purchasing (PO, GRN, Supplier Invoices, Payments).
- **Phase 3**: Public storefront (`/shop`, `/shop/[slug]`, `/checkout`, `/login`, `/register`), Customer Account Portal (`/account/**` with reorder & addresses), Back-Office Online Orders (`/orders/**` + Delivery Note PDF), Customer Credit Settings & oldest-invoice-first payment allocation + Receipt PDF.
- **Phase 4**: Auto-created `VAN` warehouse + `SalesProfile` for `SALES` users, `createSale` & `voidSale` with credit limit/overdue grace checks, Stock Requests, Stock Issues (`ISSUE_OUT`/`ISSUE_IN` + discrepancy resolution), Stock Returns (`RETURN_OUT`/`RETURN_IN`), Cash Remittances, Day Close, Direct Sales.
- **Phase 5**: Sales dashboard field-day check-in/GPS controls and standard `/sales/*` workflows; GPS APIs (`/api/tracking/ping`, `/api/tracking/live`, `/api/tracking/route`, `haversineMeters` & noise/jump filter), Leaflet live map & route playback (`/tracking`, `/tracking/[userId]`). The standalone Field PWA has been removed.
- **Phase 6**: Double-entry `postJournal`, `reverseJournal`, period lock checks, auto-posting hooks in sales & collections, Accounting screens (`/accounting/**`), Ethiopian 7-bracket income tax + 7%/11% pension + commission payroll helpers.
- **Phase 7**: Reports, role-aware Dashboards, Settings, Cron endpoints (`/api/cron/overdue-receivables`, `/api/cron/tracking-cleanup`, `vercel.json`).
- **Phase 8**: Idempotent `prisma/seed.ts`, unit tests (`tests/order-totals.test.ts`, `tests/tracking.test.ts`, `tests/payroll-tax.test.ts`, `tests/rbac-supply.test.ts`), `README.md`, and `ACCEPTANCE.md`.
