# 04 — Storefront, Customers and Online Orders (Phase 3)

Build the public shop as a separate route group `src/app/[locale]/(store)` with its own layout (header, footer), separate from the staff `(app)` shell. Reuse pharmacy primitives (shadcn components, form patterns, `Sheet`, tables, badges, locale/calendar utilities). The storefront gets the **fresh brand look** (see 07), more spacious and image-led than the dashboard, mobile-first (tested at 360px).

## 1. Public pages (no login)

**Header:** logo, search bar (with category select), language switcher (en/am), account menu (Login / Register or account links), **cart button with item-count badge** that opens the cart drawer.

**Home `/[locale]`:** hero (headline, short description, "Shop now"), featured categories grid, "Popular products" row, "How ordering works" (order online, we confirm, pay on delivery), contact/footer. Content strings and contact info from `brand.ts` and Settings.

**Shop `/[locale]/shop`:**
- Search bar (name, brand, SKU; debounced) + **category filter** (parent/child, chips on mobile) + sort (name, price, newest). URL-driven filters (`?q=&category=&sort=&page=`), server-rendered, paginated (24 per page).
- **Product card:** image (fallback placeholder), name (localized), brand, size, **price per default unit** ("ETB 120.00 / Bottle"), unit selector hint if several packagings, and an **add-to-cart icon button** (adds the default unit, qty 1, opens or pulses the drawer with a toast). Clicking the card (not the icon) goes to the details page. No stock numbers, no "out of stock" state (back office handles shortages at confirmation).
- Only `isPublished && isActive` products and their packaging units.

**Product details `/[locale]/shop/[slug]`:** image gallery, name, brand, category breadcrumb, description (localized), size, manufacturer, country of origin, **storage condition**, packaging/unit selector (each unit shows its price and "contains N base units"), quantity stepper, **Add to cart** button, delivery-fee note when `chargeDelivery` ("Delivery fee: ETB X per unit"), related products (same category). SEO: `generateMetadata`, Open Graph image, `Product` JSON-LD, `sitemap.ts`, `robots.ts`.

## 2. Cart and the right drawer
- Cart state: client store (React context + `localStorage`, key per locale-agnostic), persisted for guests, **merged into the server on login** (no server cart table; checkout reads from the client and the server re-prices everything).
- **Right-hand cart drawer** (`Sheet side="right"`): line items with image, name, unit, price, quantity stepper, remove, line total; subtotal, delivery-fee total (if any), VAT line (per settings), **grand total**; "Continue shopping" and "Checkout" buttons; empty state. Opens when the cart button is clicked or after add-to-cart.
- Totals logic lives in one shared pure function used by cart, checkout and server (`computeOrderTotals`) with unit tests: handles `pricesIncludeVat`, per-product `vatApplicable`, per-unit delivery fee, ETB rounding to 2 decimals.
- The server **always recomputes prices** from the database; never trust client prices. Enforce `minOrderAmount` from Settings.

## 3. Customer accounts
- **Register `/[locale]/register`:** email, password, confirm, business name, business type, contact person, phone, TIN (optional), trade license (optional), **first shipping address** (label, recipient, phone, region, city, subcity, woreda, street address, optional map pin using the Leaflet picker). Creates `User(role=CUSTOMER)` + `Customer(source=ONLINE)` + `CustomerAddress(isDefault=true)` atomically. Email verification link required before the first order (Nodemailer, token pattern from the pharmacy reset flow).
- **Login `/[locale]/login`**, forgot/reset password (customer-flavoured pages reusing the pharmacy flows). Rejects staff accounts with a friendly message pointing them to `/sign-in`.
- **Account area (CUSTOMER only):** Profile (business and contact info, change password, language/calendar preference), **Addresses** (list, add, edit, delete, set default; multiple allowed), **Orders** list (status badges, filter, pagination) and **Order detail** (items, totals, address, payment method, proof thumbnail, status timeline: Placed, Confirmed, Dispatched, Delivered, or Cancelled/Rejected with reason; "Reorder" button that refills the cart).
- A guest who hits `/checkout` is redirected to `/login?next=/checkout`; after login or registration they return to checkout with the cart intact.

## 4. Checkout `/[locale]/checkout`
Single page, three blocks plus order summary:
1. **Shipping address:** pick one saved address (default preselected) or add a new one inline.
2. **Payment (pay on delivery only):** radio `Cash on delivery` or `Bank transfer`. For bank transfer: show the company bank accounts flagged `showOnStorefront` (bank name, account name and number with copy buttons) and a **required payment screenshot upload** (image/PDF up to 5 MB, compressed client-side, stored in Vercel Blob). Short instruction text: "Transfer on delivery confirmation or in advance; upload the receipt."
3. **Notes + preferred delivery date** (optional).

Submit: server action with Zod validation and idempotency key → creates `SalesOrder(status=PENDING)` + items, locks prices, snapshots the address, sets `paymentVerification = PENDING` for bank transfer else `NOT_REQUIRED`. Redirects to a confirmation page ("Order SO-2026-000123 received; we will confirm shortly"). **Emails:** customer ("order received") and staff notification (ADMINs and STORE_KEEPERs with `notifyNewOrder` preference) via Nodemailer. Clear the cart.

## 5. Back-office: Orders module `/[locale]/(app)/orders`
Reuse the pharmacy list pattern (KPI cards, filters, table + mobile cards, pagination).
- **List:** KPI cards (Pending, Confirmed, Out for delivery, Delivered this month, Pending payment verification). Filters: status, payment method, verification status, date range (dual calendar), search by order number/customer. Pending orders highlighted; bell notification for new pending orders.
- **Order detail:** customer card (contact, credit info, link to customer), address snapshot + map pin, items, totals, payment info with proof preview, status timeline, notes, linked invoice and delivery note PDFs.
- **Actions by status and role** (all in transactions with server-side role checks):
  - `PENDING -> CONFIRMED` (ADMIN, SYSTEM_ADMIN): choose fulfilling **warehouse**; screen shows **per-line availability** (on-hand per warehouse, FEFO batches, near-expiry flags) and lets the admin **adjust confirmed quantities** (partial fulfilment) and add an internal note; recomputes totals; emails the customer. `PENDING -> REJECTED/CANCELLED` with mandatory reason (emails customer).
  - `CONFIRMED -> DISPATCHED` (STORE_KEEPER, ADMIN): enters delivery person name and optional vehicle; the system creates the **Sale (invoice, channel ONLINE)** with FEFO batch allocation from the chosen warehouse, deducts stock (`SALE` movements), posts journals, generates **Sales Invoice** and **Delivery Note** PDFs. Fails with a clear message if stock is insufficient (offer to edit quantities).
  - `DISPATCHED -> DELIVERED` (STORE_KEEPER, ADMIN): confirm delivery; for **cash on delivery** record amount collected and the collector (cash goes into custody, then Remittance); for **bank transfer** require a verified proof or allow the accountant to verify now.
  - **Payment verification** (ACCOUNTANT, SYSTEM_ADMIN): approve or reject the screenshot with a reason; rejection emails the customer and keeps the order open for re-upload.
  - Cancel after dispatch is not allowed; use **Void invoice** (ADMIN/ACCOUNTANT) which reverses stock and journals and returns the order to CONFIRMED.
- Customer receives an email at Confirmed, Dispatched, Delivered and Cancelled/Rejected. In-app bell notifications for staff on new orders and payments awaiting verification.

## 6. Customers module `/[locale]/(app)/customers` (replaces pharmacy credit accounts)
- **List:** KPI cards (total customers, customers with balance, total receivable, overdue amount); filters: search, source (online/field/office), route, credit enabled, balance status (owing/settled), active; **Create customer** dialog/page (used by ADMIN and by Sales route workflows).
- **Detail:** profile, addresses (multiple, with map pins), route/territory, credit settings (limit, terms, enabled; editable by SYSTEM_ADMIN, ADMIN, ACCOUNTANT), tabs: **Orders**, **Invoices**, **Payments**, **Statement** (running ledger with opening balance, PDF/Excel export), **Visits**. Actions: **Collect payment** (cash or bank transfer with proof, optional customer withholding amount and certificate no.; allocated oldest-invoice-first; creates Payment Receipt PDF), **Write off bad debt** (ACCOUNTANT/SYSTEM_ADMIN, reason mandatory, posts journal), activate/deactivate, reassign route.
- Customers created by SALES in the field are `source=FIELD`, assigned to the rep's route, visible to that rep and to admins. A customer created online with the same phone/TIN triggers a "possible duplicate" warning and a merge action for ADMIN (move orders, sales, payments, addresses to the kept record).

## 7. Edge cases to implement
- Product unpublished or deactivated after being added to cart: drop it from the cart with a notice at checkout.
- Price changed since added: show updated price, require confirmation.
- Double submit: idempotency key on checkout.
- Order partially fulfilled: invoice uses confirmed quantities; customer email lists changes.
- Email failures never block the transaction; log via `NotificationLog`.
