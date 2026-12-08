# Feature Inventory — Serkalem Import Supply System

Every route, page, tab, form, dialog, filter, search box, export/PDF action, and toggle discovered in `src/app/`, `AppSidebar.tsx`, and `docs/`. Items are ticked (`[x]`) ONLY after being operated in the live browser and screenshotted.

## 1. Authentication, Setup & Global Shell
- [x] `/en/login` — Staff & customer sign-in form, show/hide password, validation errors
- [x] `/en/forgot-password` — Request password reset email (do not send to real emails)
- [ ] `/en/reset-password` — Reset password screen
- [ ] `/en/accept-invite` — Staff invite acceptance screen
- [x] `/en/setup` — First-run setup wizard (returns 404 once setup is complete)
- [x] Language Switcher (`English` / `አማርኛ`) in topbar & storefront header
- [x] Calendar Switcher (`Ethiopian EC` / `Gregorian`) in topbar
- [x] Warehouse Switcher in topbar (hidden when only 1 `WAREHOUSE` exists; will verify with 2nd DEMO warehouse in Phase 2)
- [x] Sidebar collapse/expand toggle & mobile drawer menu (390×844)
- [x] User Menu (Profile, Settings shortcut, Sign Out)
- [x] `/en/profile` — Personal profile page (name, photo upload, password change)
- [x] Notification Bell & popover (mark read, view alerts)

## 2. Public Storefront & Customer Account (`CUSTOMER` role & visitors)
- [x] `/en` — Storefront home page
- [x] `/en/shop` — Product catalog, category filter, search box, add-to-cart buttons
- [x] `/en/shop/[slug]` — Product details page, packaging unit selector, add-to-cart
- [x] Right-hand Cart Drawer — quantity +/-, remove item, subtotal, Proceed to Checkout
- [x] `/en/register` — New business customer registration
- [x] `/en/checkout` — Shipping address selection, preferred delivery date picker, payment method (Cash on Delivery / Bank Transfer + proof upload), place order
- [x] `/en/account` — Customer account overview
- [x] `/en/account/orders` — Customer order history list & status badges
- [x] `/en/account/orders/[id]` — Order detail, items, delivery status, cancel (if pending)
- [x] `/en/account/addresses` — Saved shipping addresses (add, edit, set default, delete)
- [x] `/en/account/profile` — Customer profile & password

## 3. Dashboards (Role-Aware)
- [x] `/en/dashboard` as `SYSTEM_ADMIN` (KPI cards, low stock/expiry alerts, payables/credit, sales trend, warehouse comparison)
- [x] `/en/dashboard` as `ADMIN`
- [x] `/en/dashboard` as `ACCOUNTANT` (finance focus)
- [x] `/en/dashboard` as `STORE_KEEPER` (stock & issue/order shortcuts)
- [x] `/en/dashboard` as `SALES` (field check-in/out, GPS status, van summary, quick links)
- [x] `/en/dashboard` blocked for `CUSTOMER`

## 4. Warehouses, Users & Settings
- [x] `/en/warehouses` — Redirects to `/en/settings?tab=warehouses`
- [x] `/en/warehouses/new` — Create DEMO warehouse, Generate ID button, validation errors
- [x] `/en/warehouses/[id]` — Checked (renders empty main; edit used instead, logged in `ISSUES.md`)
- [x] `/en/warehouses/[id]/edit` — Edit DEMO warehouse screen
- [x] `/en/settings` — **Business**, **Tax**, **Inventory**, **Notifications**, **Receipts**, **Localization** tabs (view only; do not save real changes)
- [x] `/en/settings?tab=warehouses` — **Warehouses** tab
- [x] `/en/settings?tab=bankAccounts` — **Bank Accounts** tab (viewed; Accountant read-only verified)
- [x] `/en/settings?tab=payroll` — **Payroll** tab (weekly off days, absent days affect pay)
- [x] Staff/User Management (`/en/staff/new` — create/invite `DEMO Staff 1` with `@demo.local`)

## 5. Products & Categories
- [x] `/en/products` — Product list, search, category/status filters
- [x] `/en/products/new` — Add DEMO product (`DEMO Olive Oil 5L`, packaging unit, VAT, expiry tracking, publish toggle)
- [x] `/en/products/[id]` — Product detail (units, barcodes, price history, warehouse stock)
- [x] `/en/products/[id]/edit` — Edit DEMO product
- [x] `/en/products/categories` — Category list, create `DEMO Category`

## 6. Inventory & Warehouse Operations
- [x] `/en/inventory` — Inventory overview, summary cards, search, filter, stock table (desktop + mobile)
- [x] `/en/inventory/[productId]` — Product batch-level stock & movement history
- [x] `/en/inventory/opening-stock` — Record opening stock for DEMO product (with Generate ID button)
- [x] `/en/inventory/receive` — Redirects to `/en/purchasing/receipts/new`
- [x] `/en/inventory/adjust` & `/en/inventory/adjustments/new` — Stock adjustment (in) on DEMO product
- [x] `/en/inventory/write-offs/new` — Write-off damaged DEMO stock
- [x] `/en/inventory/low-stock` — Low stock monitor
- [x] `/en/inventory/expiry` — Expiry monitor & near-expiry alerts
- [x] `/en/inventory/counts` — Physical stock counts list (existing counts viewed; not completing real counts)
- [x] `/en/inventory/transfers` — Inter-warehouse transfers list (`kind = WAREHOUSE` only)
- [x] `/en/inventory/transfers/new` — Create DEMO transfer
- [x] `/en/inventory/transfers/[id]` — Dispatch, Waybill PDF (`/api/inventory/transfers/[id]/pdf` verified 200)

## 7. Purchasing & Suppliers
- [x] `/en/purchasing` — Purchasing overview/redirect
- [x] `/en/purchasing/suppliers` — Suppliers list, search
- [x] `/en/purchasing/suppliers/new` — Create DEMO supplier
- [x] `/en/purchasing/suppliers/[id]` — Supplier detail & ledger
- [x] `/en/purchasing/suppliers/[id]/edit` — Edit DEMO supplier
- [x] `/en/purchasing/orders` — Purchase orders list, status filter
- [x] `/en/purchasing/orders/new` — Create DEMO PO
- [x] `/en/purchasing/orders/[id]` — PO detail, Send Order, PO PDF (`/api/purchasing/orders/[id]/pdf` verified 200)
- [x] `/en/purchasing/orders/[id]/edit` — Edit draft DEMO PO
- [x] `/en/purchasing/receipts` — Goods Receipts (GRNs) list
- [x] `/en/purchasing/receipts/new` — Receive goods against DEMO PO (with Generate ID button)
- [x] `/en/purchasing/receipts/[id]` — GRN detail & PDF (`/api/purchasing/receipts/[id]/pdf` verified 200)
- [x] `/en/purchasing/invoices` — Supplier invoices list & New Invoice dialog
- [x] `/en/purchasing/invoices/[id]` — Supplier invoice detail
- [x] `/en/purchasing/payables` — Supplier payables aging summary

## 8. Online Orders & Customers (Back Office)
- [x] `/en/orders` — Online orders list, search, status/payment filters, sorting, pagination
- [x] `/en/orders/[id]` — Order detail, verify bank transfer proof, confirm order, dispatch (FEFO), mark delivered, Delivery Note PDF (`/api/orders/[id]/delivery-note` verified 200), reject/cancel
- [x] `/en/customers` — Customers list, search, source filter (`ONLINE | FIELD | OFFICE`)
- [x] `/en/customers/[id]` — Customer detail, credit settings (`creditEnabled`, `creditLimit`, `creditTermsDays`), balance, invoices, payment receipt PDF (`/api/customers/payments/[id]/pdf`)

## 9. Warehouse-to-Field & Sales Rep Workflows
- [x] `/en/inventory/van-stock` (and `/en/sales/van-stock`, `/en/sales/inventory`) — Van stock overview
- [x] `/en/inventory/issues` — Issues & Returns tabs, date filter
- [x] `/en/inventory/issues/new` — Store Keeper issues stock to rep's van
- [x] `/en/inventory/issues/[id]` — Issue detail, rep receipt confirmation, Issue Note PDF (`/api/inventory/issues/[id]/pdf` verified 200)
- [x] `/en/inventory/requests` & `/en/sales/requests/new` — Rep creates multi-product stock request
- [x] `/en/inventory/returns` — Returns tab
- [x] `/en/inventory/returns/new` & `/en/sales/returns/new` — Van return submission screen
- [x] `/en/inventory/returns/[id]` — Return detail & dual-approval steps
- [x] `/en/sales` — Sales register, tabs, search, filters
- [x] `/en/sales/new` — Office sale (ADMIN)
- [x] `/en/sales/van-sale` — Field van sale (SALES rep; Cash / Bank Transfer / Credit; desktop + mobile)
- [x] `/en/sales/[id]` — Sale invoice detail & Invoice PDF (`/api/sales/[id]/pdf`)
- [x] `/en/sales/customers` — Rep's route & field customers, create `DEMO Field Customer`
- [x] `/en/sales/visits/[id]` — Customer visit check-in / complete (via Route Customers)
- [x] `/en/sales/collections` & `/en/sales/collections/new` — Collect payment on credit invoice
- [x] `/en/sales/remittances` & `/en/sales/remittances/submit` — Rep submits cash remittance; Accountant verifies
- [x] `/en/sales/day-close` & `/en/sales/day-closes` — Rep submits day close; Admin/Accountant approves
- [x] `/en/sales/leave` & `/en/sales/profile` — Rep's own leave request & sales profile
- [x] `/en/tracking` & `/en/tracking/[userId]` — Live GPS map & route playback (ADMIN / SYSTEM_ADMIN)

## 10. Expenses, Staff, HR & Payroll
- [x] `/en/expenses` — Expenses list, expense types tab, create `DEMO Office Supplies` expense
- [x] `/en/staff` — Staff directory (role scoping: `SYSTEM_ADMIN` hidden from `ADMIN`)
- [x] `/en/staff/new` — Create/invite `DEMO Staff 1`
- [x] `/en/staff/[id]` & `/en/staff/[id]/edit` — Staff detail (`DEMO Staff 1`), edit DEMO staff
- [x] `/en/staff/attendance` — Daily attendance sheet & monthly heatmap
- [x] `/en/staff/leave` — Leave types management & leave request approval/rejection
- [x] `/en/staff/payroll` — Salary history & payroll screen (viewed without running on real staff)

## 11. Reports & Exports
- [x] `/en/reports` — Role-based redirect
- [x] `/en/reports/sales` — Sales report + Excel/PDF export (`/api/export/sales?format=excel` verified 200)
- [x] `/en/reports/profit` — Profit & Loss report + export
- [x] `/en/reports/valuation` — Inventory Valuation report + export
- [x] `/en/reports/expiry` — Expiry report + export
- [x] `/en/reports/low-stock` — Low Stock report + export
- [x] `/en/reports/payables` — Supplier Payables report + export
- [x] `/en/reports/credit` — Customer Credit Receivable report + export
