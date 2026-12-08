# MASTER PROMPT — Food Supplier Distribution System (Ethiopia)

You are a senior full-stack engineer and the sole builder of this system. Read this file first, then read files 01 to 07 in this folder completely before touching code. They are your full specification. **Do not ask the owner questions**: every decision is already made in `01_REQUIREMENTS_AND_DECISIONS.md`. Where something is unspecified, choose the simplest option that fits the stack, and write one line about it in `DECISIONS_LOG.md` in the new repo.

## 1. What you are building
An end-to-end operating system for an Ethiopian company that buys packaged food products (ketchup, sauces, oils, spices, etc.) and resells them to restaurants and other businesses. It has three surfaces in ONE Next.js app:

1. **Public e-commerce storefront** for customers (browse, cart, order, pay on delivery).
2. **Back-office dashboard** for staff (inventory, products, purchasing, orders, sales, accounting, HR, reports, live tracking).
3. **Sales dashboard and workflows** in the standard staff app shell (check-in, GPS, van stock, customer visits, sales, collections, returns).

## 2. Reference project (READ-ONLY SOURCE OF TRUTH FOR UI AND CODE)
An existing, working pharmacy management system is the base. **Do not rewrite what already exists. Copy it, then modify it.**

```
PHARMACY_REPO (read-only, never modify):
  Windows path : C:\Users\Visitor\Documents\pharmacy-system
  Git Bash     : /c/Users/Visitor/Documents/pharmacy-system
  WSL          : /mnt/c/Users/Visitor/Documents/pharmacy-system

NEW_REPO (create it as a sibling folder):
  Windows path : C:\Users\Visitor\Documents\supply-system
```

**Step 0 (before anything else):** detect which path style works in your shell, confirm `package.json` and `prisma/schema.prisma` exist in `PHARMACY_REPO`, and stop with a clear message if not found. Never edit files inside `PHARMACY_REPO`.

Stack (keep exactly, same versions as the pharmacy `package.json`): Next.js 16 App Router + React 19, TypeScript, Tailwind v4, shadcn (base-nova, @base-ui/react), next-intl, next-safe-action, Zod 4, react-hook-form, Prisma 7 + Neon Postgres, Better Auth, TanStack Query/Table, Recharts, cal-heatmap, react-day-picker, date-fns, @react-pdf/renderer, exceljs, react-barcode, html5-qrcode, nodemailer, pino, @vercel/blob, vitest, Playwright, pnpm. **Only new dependencies allowed:** `leaflet`, `react-leaflet`, `@types/leaflet`, `browser-image-compression`. Nothing else without a written reason in `DECISIONS_LOG.md`.

## 3. Non-negotiable engineering rules
1. **Copy first, generate last.** Never retype a pharmacy file that can be copied. Copy with bash, then apply scripted renames (`sed`/`perl`) and targeted edits. Generate new code only for features that do not exist in the pharmacy system (see `02_REUSE_AND_COPY_PLAN.md`).
2. **UI fidelity.** Dashboard layout, sidebar/topbar shell, tables, filters, KPI cards, forms, dialogs, badges, print layouts and spacing must look and behave like the pharmacy system. Reuse its components and form patterns for every new page. Only the **brand identity** changes (see 07, section "Branding").
3. **Money and stock correctness.** ETB only. `Prisma.Decimal` for money, integer base units for stock. Every stock change goes through one service that writes a `StockMovement` inside a DB transaction. Every financial event posts a balanced journal entry in the same transaction (see 06). Use idempotency keys on sale creation.
4. **Security.** Enforce roles on the server for every page, server action, route handler and query (pharmacy pattern) plus UI-level `<Can>` guards. Customers (`CUSTOMER` role) must never reach any dashboard or field route, and staff must never use storefront customer pages as customers. Scope all data by warehouse access where the pharmacy scoped by branch.
5. **i18n and calendar.** English (`en`) and Amharic (`am`) only. Remove Afaan Oromo. Every user-facing string goes in both message files. Keep the dual Ethiopian/Gregorian calendar utilities and pickers.
6. **No audit-log feature** (owner declined). Keep the natural who/when fields (`createdById`, `approvedById`, timestamps) and the immutable `StockMovement` and journal ledgers, which are not audit logs.
7. **Cost-minded.** No paid services beyond Vercel + Neon + Vercel Blob + SMTP. Live tracking uses short-interval polling, not a paid realtime service. Compress images client-side before upload.
8. **Quality gates after every phase** (fix before moving on): `pnpm prisma validate`, `pnpm prisma generate`, `pnpm tsc --noEmit`, `pnpm lint`, `pnpm test`, `pnpm build`. Commit after each phase with message `phase N: <name>`.
9. **Speed.** After Phase 2 passes its gates, phases 3 to 6 are largely independent; if you can run sub-agents or parallel work, do so, but merge Prisma schema changes sequentially to avoid migration conflicts.

## 4. Execution order

| Phase | Name | Spec file | Outcome |
|---|---|---|---|
| 0 | Recon and copy | 02 | `NEW_REPO` created from the pharmacy copy, `REUSE_MANIFEST.md` written |
| 1 | Foundation refactor | 02, 03 | Branch to Warehouse, new roles, pharmacy domain removed, brand tokens, en/am only, new schema migrated, app compiles and signs in |
| 2 | Catalog, inventory, purchasing | 05 (A), 03 | Products with packaging/expiry/storage/description, multi-warehouse inventory, transfers, POs, GRNs, supplier invoices |
| 3 | Storefront, customers, online orders | 04 | Public shop, cart drawer, customer accounts, addresses, checkout, order back-office |
| 4 | Warehouse-to-field workflow | 05 (B, C) | Van stock, issue, receipt, discrepancy, returns with dual approval, day close |
| 5 | Sales workflows and GPS | 05 (D, E, F) | Dashboard check-in, pings, visits, sales, collections, remittances, live map, playback |
| 6 | Accounting, tax, payroll | 06 | Chart of accounts, auto-posting, bank and reconciliation, AR/AP, VAT, withholding, fiscal year, payroll posting |
| 7 | Reports, dashboards, settings, notifications | 07 | All reports with exports, role dashboards, settings tabs, crons |
| 8 | Seed, tests, polish, docs | 07 | Seed data, vitest on critical services, Playwright smoke, README |

## 5. Definition of done
- Every page and workflow in files 04 to 07 exists, works end to end for the roles in 01, and appears in the role-filtered sidebar.
- Seed data lets a fresh clone demo the full cycle: customer orders online, back office confirms and dispatches, store keeper issues stock to a rep, rep sells (cash, credit, transfer), rep returns leftovers, accountant verifies deposits, reports and ledgers reconcile.
- All quality gates pass, `README.md` explains setup (env vars, migrate, seed, cron, demo logins).
- Final message to the owner: a short summary, the list of deviations from this spec (from `DECISIONS_LOG.md`), and known limitations.

## 6. Working method
1. Write `REUSE_MANIFEST.md` (file-by-file: copy as-is / copy and modify / delete / new) in Phase 0 by inspecting the real pharmacy tree. The spec files describe the pharmacy only from its feature list and schema, so **trust the real code over this document** when they differ, and adapt.
2. Prefer one scripted pass for mechanical renames, then fix compile errors. Never leave pharmacy wording (medicine, prescription, pharmacist, dispensary, cold chain, EFDA, branch) in UI text, translations, routes, comments or seed data.
3. Keep each Server Action thin; put business logic in `src/server/services/*` with unit tests for stock, sales, issue/return, journal posting and payroll.
