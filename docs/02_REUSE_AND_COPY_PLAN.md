# 02 — Reuse and Copy Plan (Phase 0 and Phase 1)

## 1. Phase 0 — copy the pharmacy project into the new repo

Run these in Git Bash or WSL (adjust the path style to what works). The pharmacy repo is only read.

```bash
# --- paths (pick the style that exists on this machine) ---
if   [ -d "/c/Users/Visitor/Documents/pharmacy-system" ];     then ROOT="/c/Users/Visitor/Documents"
elif [ -d "/mnt/c/Users/Visitor/Documents/pharmacy-system" ]; then ROOT="/mnt/c/Users/Visitor/Documents"
else echo "PHARMACY_REPO NOT FOUND - stop and report"; exit 1; fi
PHARMACY="$ROOT/pharmacy-system"
NEW="$ROOT/supply-system"

test -f "$PHARMACY/package.json" && test -f "$PHARMACY/prisma/schema.prisma" || { echo "not a valid pharmacy repo"; exit 1; }

# --- copy without build artifacts, git history, secrets ---
mkdir -p "$NEW"
tar -C "$PHARMACY" \
  --exclude=node_modules --exclude=.next --exclude=.git --exclude='.env' --exclude='.env.*' \
  --exclude=coverage --exclude=playwright-report --exclude=test-results --exclude=.turbo \
  -cf - . | tar -C "$NEW" -xf -

cd "$NEW"
git init && git add -A && git commit -m "phase 0: baseline copy of pharmacy-system"
cp .env.example .env.local 2>/dev/null || true   # then ask nothing: use placeholder values, document in README
pnpm install
```

Then inspect the real tree and write `REUSE_MANIFEST.md`:

```bash
cd "$NEW"
find . -path ./node_modules -prune -o -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.json' -o -name '*.prisma' -o -name '*.css' \) -print | sort > /tmp/files.txt
grep -rIl -i -E "pharmac|medicine|prescription|dispens|cold.?chain|efda|dosage|controlled|telebirr|branch|cashier|shift" src prisma messages 2>/dev/null | sort > /tmp/pharmacy_terms.txt
```

`REUSE_MANIFEST.md` columns: `path | action (KEEP / MODIFY / DELETE / NEW) | notes`.

## 2. Reuse map (feature to action)

| Pharmacy feature | Action | Becomes |
|---|---|---|
| Better Auth, forgot/reset password, accept-invite, setup wizard, profile | KEEP, MODIFY roles | Staff auth + first-run setup (creates SYSTEM_ADMIN, company settings, first warehouse) |
| App shell (sidebar, topbar, notification bell, locale and calendar toggles, branch switcher) | MODIFY | Warehouse switcher (kind=WAREHOUSE only), roles, new nav, `om` removed |
| Dashboard (Owner/Manager/Pharmacist/Cashier) | MODIFY | System Admin/Admin/Accountant/StoreKeeper/Sales dashboards (07) |
| POS dispensary, barcode hook, camera scanner, payment modal | MODIFY and move | Field sales "New Sale" screen at `/sales/van-sale` (no shift gate, no split, no Telebirr); keep barcode scanner hook for warehouse screens |
| Shift management | DELETE | Replaced by `FieldDay` check-in and `DayClose` (05) |
| Sales history and sale detail | MODIFY | Sales and invoices list/detail (all channels) |
| Credit accounts | MODIFY | Customers module + receivables (customer detail with ledger, statement, collect payment) |
| Inventory overview, product stock detail, opening, receive, adjust, write-off, low-stock, expiry, counts | KEEP, rename | Same pages, per warehouse; add manufacture date, storage condition |
| Inter-branch transfers | KEEP | Inter-warehouse transfers (only `kind=WAREHOUSE`) |
| Product catalog, categories, barcode labels, price history | MODIFY | Products (with description, images, packaging, storage, delivery fee flag), categories (hierarchy, images), labels |
| Dosage forms, medicine details | DELETE | n/a |
| Purchasing (suppliers, PO, GRN, invoices, payables) | KEEP, extend | Add VAT and withholding on invoices and payments, bank account link |
| Expenses and expense types | KEEP, extend | Paid-from bank/petty cash, VAT input, attachment, GL account |
| Reports and exports (7 views) | MODIFY and extend | Report catalog in 07 |
| Staff, attendance, leave, payroll, payslip PDF, cal-heatmap | KEEP, extend | Add commission, income tax, pension lines; sales reps are employees |
| Settings tabs | MODIFY | Tabs in 07 |
| Crons: expiry-alerts, low-stock, daily-summary | KEEP | Plus overdue-receivables, tracking-cleanup, field-day auto-close |
| PDFs (sale, PO, payslip) | KEEP, extend | New documents in 01 section 4 |
| Offline catalog cache | DELETE | No offline mode |
| Landing page | REPLACE | Storefront home (04) |

## 3. Scripted renames (Phase 1) — run, then fix compile errors by hand

Order matters. Work on a clean git state, commit before and after. Show the diff stat before committing.

```bash
cd "$NEW"
# 3.1 Domain terms in code, routes, messages (adjust globs to the real tree)
FILES=$(grep -rIl -E "." src messages prisma 2>/dev/null)

# Branch -> Warehouse (identifiers). Do word-boundary, case-aware passes.
perl -pi -e 's/\bUserBranch\b/UserWarehouse/g; s/\buserBranches\b/userWarehouses/g; s/\bBranch\b/Warehouse/g; s/\bbranches\b/warehouses/g; s/\bbranchId\b/warehouseId/g; s/\bbranch\b/warehouse/g; s/\bBRANCH_MANAGER\b/ADMIN/g; s/\bOWNER\b/SYSTEM_ADMIN/g; s/\bPHARMACIST\b/STORE_KEEPER/g; s/\bCASHIER\b/SALES/g' $FILES

# Routes folder renames (git mv, then fix imports): catalog->products, credit-accounts->customers, branches->warehouses
git mv "src/app/[locale]/(app)/catalog"         "src/app/[locale]/(app)/products"         2>/dev/null
git mv "src/app/[locale]/(app)/credit-accounts" "src/app/[locale]/(app)/customers"        2>/dev/null
git mv "src/app/[locale]/(app)/branches"        "src/app/[locale]/(app)/warehouses"       2>/dev/null
```

Then, by hand or with targeted edits:
- Delete: `MedicineDetails`, `DosageForm`, shift pages/actions, prescription fields (`prescriberName`, `patientName`, `prescriptionRef`, `prescriptionDate`), `isControlled`, `efdaRegistrationNo`, `TELEBIRR`, `offline-catalog`, Afaan Oromo (`om`) messages and locale config, pharmacy illustrations and copy.
- Replace "medicine / medication / drug / dispense / pharmacy / Rx / cold-chain" in UI text and both message files with the right product wording (product, item, supply, sale, company, storage condition).
- Update `next-intl` routing to `['en','am']`, default `en`.
- Update seed script references; the old seeds are replaced in Phase 8.
- Role helpers, `<Can>` guards, sidebar visibility, middleware: new role set from 01.

## 4. Route plan (final)

```
/[locale]                      storefront home           (public)
/[locale]/shop                 product listing + search + category filter (public)
/[locale]/shop/[slug]          product details (public)
/[locale]/login, /register, /forgot-password, /reset-password   customer auth
/[locale]/account, /account/orders, /account/orders/[id], /account/addresses, /account/profile   (CUSTOMER only)
/[locale]/checkout             (CUSTOMER only; guests are redirected to login and return)

/[locale]/sign-in, /setup, /accept-invite, /forgot-password-staff   staff auth (pharmacy pages kept)
/[locale]/(app)/dashboard, products, inventory, purchasing, orders, sales, customers,
                expenses, accounting, staff, reports, tracking, warehouses, settings, profile   (staff only)
/[locale]/(app)/sales/...      sales workflows in the standard staff shell
/api/...                       auth, cron, export, pdf, tracking pings/live, uploads
```

Route-group layouts must hard-block by role: a `CUSTOMER` session opening `(app)` is redirected to `/account`; a staff session opening `/account` or `/checkout` is redirected to `/dashboard`.

## 5. Brand and design tokens
Centralize in `src/config/brand.ts` (name, logo, tagline, contact info, social links) and CSS variables in `globals.css`. Keep the pharmacy component styles (radius, density, table and form patterns) and only change the palette and logo. See 07 "Branding".
