# 01 — Requirements and Final Decisions

These are final. Do not re-ask. Items marked **[Chosen]** were delegated to you by the owner and are decided here.

## 1. Business
- Company **buys and resells** packaged goods to restaurants (any business or person may buy). No manufacturing.
- Currency **ETB** only. Single price list for everyone (no tiers, promotions or discounts at the system level). Prices are visible to visitors before login. Stock levels are **never shown** on the public site.
- Multiple warehouses with inter-warehouse transfers. Sales reps carry **van stock**.
- Languages: English and Amharic. Dual calendar (Ethiopian and Gregorian), user and system default configurable.
- Email-only authentication and email-only notifications (no SMS).

## 2. Roles (final; no other user types)
`SYSTEM_ADMIN`, `ADMIN`, `ACCOUNTANT`, `STORE_KEEPER`, `SALES` (staff, with dashboard or field access) and `CUSTOMER` (storefront only, **no dashboard access**). Customers are customer records with a login; there are no driver, purchaser, HR or sales-manager users.

Mapping to the pharmacy: `OWNER` to `SYSTEM_ADMIN`, `BRANCH_MANAGER` to `ADMIN`, `PHARMACIST` to `STORE_KEEPER`, `CASHIER` to `SALES`, new `ACCOUNTANT`.

`SYSTEM_ADMIN` and `ADMIN` have full system CRUD access. Only `SYSTEM_ADMIN` can create, view, update, or deactivate a `SYSTEM_ADMIN` account; `ADMIN` manages all other users. `SYSTEM_ADMIN` is not an employee and is excluded from staff, attendance, leave, and payroll records. Leave types are managed from Staff → Leave by `ADMIN` and `SYSTEM_ADMIN`; types with applications are deactivated rather than deleted.

| Area | SYSTEM_ADMIN | ADMIN | ACCOUNTANT | STORE_KEEPER | SALES |
|---|---|---|---|---|---|
| Dashboard (role-aware) | all | all | finance | stock | own field summary |
| Products, categories | CRUD | CRUD | view | view | view (field) |
| Inventory (stock, batches, counts, adjust, write-off, opening) | all | all | view + valuation | all (own warehouses) | no |
| Warehouse transfers | all | all | view | create/dispatch/receive | no |
| Purchasing (suppliers, PO, GRN) | all | all | view | receive goods (GRN) | no |
| Supplier invoices and payments | all | all | all | no | no |
| Online orders | all | all | verify payment, view | dispatch, deliver | no |
| Customers | all | all | view + credit settings | view | own route + own-created (field) |
| Issue / return with van stock | all | all | view | create/approve (store side) | confirm receipt, create return (sales side) |
| Field sales, visits, collections | all | all | view | no | own |
| Live tracking and playback | yes | yes | no | no | own status only |
| Remittance verification, day-close approval | yes | yes | yes | no | submit own |
| Accounting (ledger, bank, reconciliation, AR/AP, tax) | all | all | all | no | no |
| Expenses | all | all | all | no | no |
| Staff directory, attendance, leave | all | all | view | no | own leave request |
| Payroll and pay fields | all | all | all | no | own payslip |
| Reports | all | all | financial | stock | own performance |
| Settings | edit | edit | tax/bank tabs edit | no | no |
| User management | all | all except SYSTEM_ADMIN | no | no | no |

Sales users land on the standard `/[locale]/dashboard` and use the shared staff application shell for field workflows.

## 3. Online store (see 04)
Browse with search and category filter, product cards with add-to-cart icon, product details page with add-to-cart, **right-hand cart drawer** preview, sign-up required at checkout (contact info + shipping address captured in profile), multiple saved shipping addresses, checkout and order tracking. **Pay on delivery** only: cash on delivery, or bank transfer with **payment screenshot upload**. No online credit. Back office confirms every order. Per-product option for delivery fee (yes/no).

## 4. Sales channels and payment rules
- Channels: `ONLINE` (customer order), `FIELD` (rep sells from van stock), `OFFICE` (admin/store creates a sale directly, optional).
- Sale payment is **one method only**: `CASH`, `BANK_TRANSFER` or `CREDIT` (no split, no Telebirr).
- Bank transfer needs proof image (screenshot/receipt) and is verified by the accountant.
- **[Chosen] Credit:** per-customer `creditEnabled`, `creditLimit`, `creditTermsDays` (set by SYSTEM_ADMIN, ADMIN or ACCOUNTANT). A credit sale is blocked if it would exceed the limit, or if the customer has an invoice overdue beyond a configurable grace days (settings, default 0, toggle on). Credit never available for online orders. Payments on account are allocated oldest invoice first; partial payments allowed. Overdue reminder emails to customers (toggle in settings).
- **[Chosen] Cash handling:** cash collected by a rep (or by whoever marks an online COD order delivered) is "cash in custody" until deposited. The rep submits a **Cash Remittance** (bank account, amount, deposit slip photo, reference). The accountant verifies it. Variances are **recorded only** (never auto-deducted from pay).
- **[Chosen] Documents (A4 PDF, pharmacy PDF pattern):** Sales Invoice (with manual field for the ERCA fiscal receipt/e-invoice number), Delivery Note (online orders), Payment Receipt (collections), Stock Issue Note, Stock Return Note, Purchase Order, Goods Receipt, Transfer Waybill, Remittance Slip, Payslip. Numbering via `DocumentSequence`: `SO, INV, DN, RCT, ISS, RET, REQ, PO, GRN, TRF, SC, JV, DEP, CUS`.
- **[Chosen] No customer returns, no credit notes.** Mistakes are handled by **voiding** an invoice (ADMIN or ACCOUNTANT, mandatory reason, before day close approval) which reverses stock, payment and journals automatically.

## 5. Warehouse to field workflow (see 05)
1. Store keeper **pushes** (issues) stock from a warehouse to a rep. **[Chosen]** A rep may also create a lightweight **Stock Request**; the store keeper approves it by converting it to an issue, or rejects it.
2. Store keeper approves/dispatches (warehouse stock decreases now). Rep confirms receipt line by line. Differences go to **discrepancy handling** (resolved by store keeper; recorded only).
3. Rep sells only from **van stock**; sales deduct van stock.
4. Rep returns unsold stock; **both parties approve** (rep submits, store keeper counts and approves, rep acknowledges any difference). Warehouse stock increases on completion.
5. Day close reconciles issued, sold, returned, damaged, cash, transfers and credit.
No manager approval step. No offline mode.

## 6. Field GPS tracking (see 05)
Tracking runs **only while the rep is checked in for the day**. Live map (OpenStreetMap) with a list of reps, route history playback, distance traveled, customer visit check-ins. Fixed territories and routes. Commission is optional and configured in settings.

## 7. Accounting (see 06)
Simple bookkeeping with an automatic double-entry ledger behind friendly screens. Bank accounts, petty cash, bank reconciliation, AR and AP aging, customer and supplier statements, bad-debt write-off, VAT (15%), withholding tax, fiscal year (configurable, default Ethiopian Hamle 1 to Sene 30), period lock. **No trial balance page. No fixed assets. No multi-currency or landed cost.** Payroll is simple and posts to accounting.

## 8. Inventory (see 05)
Batch and expiry tracking with **FEFO**, batch cost, manufacture date, storage condition, opening stock, direct receive, adjustments, write-offs, physical counts, low-stock and expiry monitors, barcode labels. Near-expiry rules are configurable in settings (alert days; optional "do not sell or issue batches expiring within N days").

## 9. Explicitly out of scope
Prescriptions, controlled drugs, dosage forms, EFDA, shifts and thermal POS gate, Telebirr, Afaan Oromo, offline mode, audit-log module, fixed assets, trial balance, multi-currency, landed cost, purchase requisitions, price lists, promotions, customer returns and credit notes, SMS and push notifications, native mobile apps, payment gateways.
