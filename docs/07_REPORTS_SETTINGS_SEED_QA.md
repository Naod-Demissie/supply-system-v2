# 07 — Reports, Dashboards, Settings, Branding, Seed, QA (Phases 7 and 8)

## 1. Reports `/[locale]/(app)/reports/[type]` (extend the pharmacy report framework)
Filter bar: warehouse (SYSTEM_ADMIN and ADMIN may choose "All"), dual-calendar date range, plus type-specific filters. Export Excel and PDF via `/api/export/[type]` (exceljs, react-pdf) for every report. Role access per the matrix in 01.

| Type | Content | Roles |
|---|---|---|
| `sales` | Sales summary and breakdown by channel, product, category, customer, rep, route, warehouse, payment method, day/month; voided excluded | SA, AD, AC |
| `profit` | Revenue, COGS, gross margin by product/category, expenses, net profit | SA, AD, AC |
| `valuation` | Stock valuation per warehouse and per batch (batch cost) | SA, AD, AC, SK |
| `expiry` | Expired and expiring-soon batches with configurable alert days | SA, AD, SK |
| `low-stock` | Low and out-of-stock per warehouse | SA, AD, SK |
| `stock-movement` | Ledger by product/warehouse/type/date | SA, AD, SK, AC |
| `van-stock` | Current van stock per rep, value, expiry flags | SA, AD, SK, AC |
| `issue-return` | Issues, receipts, returns, discrepancies and shortages per rep and period | SA, AD, SK, AC |
| `receivables` | AR aging, overdue, customer balances | SA, AD, AC |
| `payables` | AP aging by supplier | SA, AD, AC |
| `customer-statement`, `supplier-statement` | Running ledgers (also from detail pages) | SA, AD, AC |
| `collections` | Customer payments and verification status | SA, AD, AC |
| `cash-custody` | Cash held per rep, remittances, variances | SA, AD, AC |
| `vat` | Output vs input VAT per period | SA, AD, AC |
| `withholding` | Withheld from suppliers and by customers | SA, AD, AC |
| `pnl`, `cashbook`, `bank-book` | Profit and loss, cash book, bank book | SA, AD, AC |
| `expenses` | By type/warehouse/period | SA, AD, AC |
| `orders` | Online orders funnel (placed, confirmed, delivered, cancelled), fulfilment time | SA, AD |
| `rep-performance` | Sales, collections, visits, distance, active hours, conversion (visits with sale), commission | SA, AD (SALES sees own) |
| `payroll`, `attendance`, `leave` | Payroll summary, attendance summary, leave balances | SA, AD, AC (payroll); SA, AD (attendance, leave) |

## 2. Dashboards (adapt pharmacy `OwnerDashboard`, etc.)
- **System Admin / Admin:** today and month sales (all channels), orders pending/confirmed/out for delivery, gross margin, receivables and overdue, payables due, low-stock and expiring counts, cash in custody, reps online now (count + link to tracking), sales trend chart, per-warehouse performance table, top products and customers.
- **Accountant:** cash and bank balances, unverified payment proofs, pending remittances, receivables/payables aging summary, VAT payable this period, day closes awaiting approval, month profit.
- **Store keeper:** low stock, expiring/expired batches, orders to dispatch, issues pending receipt/discrepancies, returns to count, transfers to receive, quick actions (issue stock, receive goods, count).
- **Sales (dashboard field-day section):** see 05 section D.

## 3. Settings `/[locale]/(app)/settings` (tabs; SYSTEM_ADMIN and ADMIN edit, except as noted in 01)
1. **Business:** company name (en/am), logo, TIN, VAT registration no., trade license, contact info, storefront text.
2. **Bank accounts and petty cash** (links to accounting accounts; flag which show on the storefront).
3. **Tax:** VAT rate, prices include VAT, withholding configuration.
4. **Inventory:** default expiry alert days, default low-stock threshold, `blockNearExpiryDays`.
5. **Sales and credit:** minimum order amount, storefront enabled, credit overdue rules and grace days, reminder emails, commission configuration.
6. **Notifications:** low-stock, expiry, daily summary, new-order, overdue emails (email only).
7. **Receipts and documents:** invoice footer text, document header/bank details.
8. **Localization:** default language (en/am), default calendar.
9. **Payroll:** weekly off days, unpaid-absence rules, pension rates, income tax brackets table.
10. **Fiscal year:** start month/day (Ethiopian), generate years and periods.
11. **Tracking:** ping interval, stale threshold, retention days, auto check-out time.
12. **Warehouses:** embedded warehouse table (VAN locations hidden), create/edit.
13. **Territories and routes:** CRUD and assignments.

## 4. Branding (fresh look, same structure)
Create `src/config/brand.ts` and design tokens in `globals.css`. Choose a **warm, food-industry palette** (suggested: primary tomato red `#C8372D`, secondary deep green `#2F6B3F`, accent amber `#F2A33A`, warm neutral backgrounds `#FAF7F2`, ink `#1F1A17`), with light and dark themes via `next-themes`. Use a clean sans font that supports Ethiopic (Noto Sans / Noto Sans Ethiopic through `next/font`). Dashboard keeps the pharmacy's layout, spacing, radius and component styles with the new palette and logo; the storefront uses the same tokens with larger imagery and spacing. Logo/name placeholders come from Settings/brand file ("Your Company" until the owner replaces them). Do not copy pharmacy imagery or colors.

## 5. Seed data (`prisma/seed.ts`, replace pharmacy seeds; idempotent)
- Company settings, 2 warehouses ("Main Warehouse - Addis Ababa", "Warehouse 2"), territories and routes (e.g. Bole, Kazanchis, Piassa, Megenagna).
- Users (password printed only in the README, development only): 1 SYSTEM_ADMIN, 1 ADMIN, 1 ACCOUNTANT, 1 STORE_KEEPER, 2 SALES (each with employee profile, route and VAN location), 3 CUSTOMER logins.
- Categories: Sauces and Condiments, Cooking Oils, Spices and Seasonings, Canned and Tomato Products, Dairy and Cream, Beverages, Disposables and Packaging. 25 to 30 products with realistic Ethiopian-market items, packaging units (e.g. bottle -> box of 12 -> carton of 24; sachet -> box; jerrycan), prices, storage conditions, descriptions (en + am), published flags, some with delivery fee.
- Suppliers (5), opening stock with batches/expiry/manufacture dates (some near expiry), 15 restaurant/hotel customers (some credit-enabled with limits), customer addresses.
- Chart of accounts, fiscal year (current Ethiopian year) and periods, bank accounts (2 banks + petty cash), expense types with accounts, leave types, tax brackets, sample purchase orders and goods receipts, a few issued/received/returned van cycles, sales (cash, transfer, credit), collections, remittances, online orders in each status, attendance and a payroll draft, historical location pings for one rep (to demo playback).
- Script `prisma/seed-demo-live.ts` that simulates a rep moving along a route (writes pings every few seconds) so the live map can be demoed without a phone.

## 6. Tests
- **Vitest (must exist, must pass):** `computeOrderTotals` (VAT inclusive/exclusive, delivery fees, rounding); FEFO allocation (multi-batch, near-expiry skip, insufficient stock); `createSale` for cash/transfer/credit (credit limit and overdue block); issue -> receipt -> discrepancy resolution; return dual approval with good/damaged/expired/missing; void reversal; `postJournal` balance and period lock; each auto-posting rule produces a balanced entry; withholding calculation; payroll (unpaid days, pension, tax brackets, commission); haversine distance filter and ping validation; role guards for CUSTOMER vs staff routes.
- **Playwright smoke (headless):** customer registers, browses, adds to cart (card icon and details page), drawer shows items, checks out with bank transfer + screenshot; admin confirms and dispatches; store keeper issues stock to a rep; rep (mobile viewport) confirms, checks in, creates a customer, makes a credit sale, submits return; store keeper counts; rep submits day close and remittance; accountant verifies; reports load and export; customer cannot open `/dashboard`; en/am switch works.
- Add a script `pnpm check` = prisma validate + tsc + lint + vitest + build.

## 7. Deployment and README
Vercel + Neon + Vercel Blob + SMTP. `.env.example` with all variables (DATABASE_URL, BETTER_AUTH_*, SMTP_*, BLOB_READ_WRITE_TOKEN, CRON_SECRET, NEXT_PUBLIC_MAP_TILE_URL, NEXT_PUBLIC_APP_URL). `vercel.json` cron entries: expiry-alerts, low-stock, daily-summary, overdue-receivables, tracking-cleanup. README: setup, migrate, seed, demo logins and credentials (dev only), role guide, standard Sales dashboard/workflow guide, GPS limitation, tile-usage note (OSM tile server is for light use; swap `NEXT_PUBLIC_MAP_TILE_URL` for a free-tier provider or self-hosted tiles if traffic grows), the list of tax defaults to confirm with the accountant, and a short user manual per role.

## 8. Final acceptance checklist (the agent must tick every item in `ACCEPTANCE.md`)
Every page in 04 to 07 reachable from the sidebar by the right roles; no pharmacy terminology anywhere (`grep -ri -E "pharmac|medicine|prescription|dispens|cold.?chain|efda|dosage|telebirr|cashier|branch" src messages prisma` returns nothing except intentional DB names); en and am messages have identical keys; ETB formatting everywhere; every stock change has a movement and every financial event a balanced journal; customers cannot reach staff areas; all gates in 00 section 3 pass; seed + demo script run on a clean database.
