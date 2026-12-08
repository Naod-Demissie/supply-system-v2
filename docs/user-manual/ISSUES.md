# Issues & Doc-vs-App Differences Log

Items discovered while operating the live app in production mode.

## Doc vs App Differences
1. **Accounting module (`/accounting`):** `docs/06_ACCOUNTING_TAX_PAYROLL.md` describes `/[locale]/(app)/accounting` pages, but no `/accounting` route exists in `src/app/[locale]/(app)/`. Accounting/finance workflows live under `/expenses`, `/purchasing/payables`, `/customers`, `/sales/remittances`, `/reports`, and `/settings?tab=bankAccounts`.
2. **Role enum naming:** `docs/` and the login table initially referred to `SUPER_ADMIN`, whereas the running app uses `SYSTEM_ADMIN` (for `superadmin@supply.et`).
3. **Package manager:** `pnpm` is not installed in this environment; `npm.cmd` is used to build and start the app.
4. **Port 3000 occupied:** Port 3000 was already in use, so the production server for manual capture is running on `http://localhost:3005`.
5. **Settings → Warehouses lists VAN locations:** Both `VAN` warehouses and physical `WAREHOUSE` records appear in `Settings → Warehouses` (and in `Staff → New → Assigned Warehouses`).
6. **Leftover pharmacy wording in UI:** `/en/warehouses/new` placeholder says `Warehouse Code (e.g. BR01)`, and `/en/staff` table header says `Assigned Branches`.
7. **Accountant Settings permissions:** `docs/01_REQUIREMENTS_AND_DECISIONS.md` says Accountant can edit tax/bank tabs, but in the running app `/en/settings` shows a read-only banner (`Viewing settings in read-only mode`) for `ACCOUNTANT` across the 3 visible tabs (`Bank Accounts`, `Tax`, `Warehouses`).
8. **Warehouse detail route (`/en/warehouses/[id]`):** Navigating to `/en/warehouses/[id]` renders an empty `<main>` area; warehouse management is done via `/en/settings?tab=warehouses` and `/en/warehouses/[id]/edit`.
9. **Leftover pharmacy placeholders in Products:**
   - `/en/products/categories` Add Category placeholder says `e.g. Antibiotics, Analgesics, Medical Supplies...`
   - `/en/products/new` Packaging Units helper says `e.g. strip of 10, box of 100`, Base Unit placeholder says `e.g. tablet, piece, bottle`, and Track Batch Expiry helper says `disable for durable devices`.
10. **Leftover pharmacy wording in Inventory:**
    - `/en/inventory/adjustments/new` notes label says `Notes / Clinical Explanation`.
    - `/en/inventory/transfers/[id]` summary card says `units (1 drug)`.
11. **Direct receive route:** `/en/inventory/receive` redirects to `/en/purchasing/receipts/new`.
12. **Leftover pharmacy placeholder in Suppliers:** `/en/purchasing/suppliers/new` Supplier Name placeholder says `e.g. Ethiopian Pharmaceuticals Supply Agency (EPSA)`.
13. **Leftover pharmacy page title in Customers:** `/en/customers` browser `<title>` says `Credit Accounts | Serkalem Import`.
