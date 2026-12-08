# 05 — Products, Inventory, Warehouse-to-Field Workflow, Field Sales and GPS (Phases 2, 4, 5)

## A. Products, inventory, purchasing (Phase 2) — mostly copy and rename

**Products `/products`** (from pharmacy catalog): list with filters (category, storage condition, published, active), create/edit/view with: name (en + am), slug (auto), brand, category, size, variant, manufacturer, country of origin, description (en + am, textarea), images (multiple, Vercel Blob, compressed client-side, first = cover), base unit name, **multi-unit packaging** (rows: unit name, factor, barcode, default price, sellable, purchasable; exactly one base unit), `trackExpiry`, expiry alert days override, **storage condition + notes**, VAT applicable, **charge delivery fee (yes/no) + fee per unit**, **published to storefront** toggle, active. Price history tab. Categories CRUD with hierarchy, images, ordering. Barcode label generator kept. Remove dosage forms page.

Legacy SKU values remain in the database for compatibility but are not editable or included in seed products.

**Inventory** (pharmacy pages kept per warehouse): overview with summary cards (tracked products, low stock, expiring, stock valuation visible to STORE_KEEPER, ADMIN, ACCOUNTANT and SYSTEM_ADMIN; never to SALES), product stock detail with batches (add manufacture date column) and ledger, opening stock, direct receive, adjustments, write-offs, low-stock monitor, expiry monitor, physical counts, **inter-warehouse transfers** (only `kind=WAREHOUSE`; waybill PDF). Add **Van Stock** view (below).

**Near-expiry rules (Settings):** `expiryAlertDays` default and per-product override; optional `blockNearExpiryDays`: FEFO picking for sales, orders and issues **skips** batches expiring within N days (shown to store keeper/admin as "blocked, near expiry" with an override-with-reason action for ADMIN only).

**FEFO service** `allocateFefo(warehouseId, productId, baseQty, {excludeNearExpiry})` returns batch allocations or throws `INSUFFICIENT_STOCK`. Single implementation used by orders, field sales, issues, transfers.

**Stock service** `applyStockMovement(tx, {...})` is the only way stock changes. It writes `StockMovement`, updates `StockBatch.quantityOnHand` (never below 0), and triggers journal posting hooks (06).

**Purchasing** (pharmacy kept, extended per 03/06): suppliers (with bank details and TIN), purchase orders (destination warehouse, A4 PDF), goods receipts (batch number, **manufacture date**, expiry, qty, cost per purchase unit converted to base-unit cost, increments warehouse stock atomically), supplier invoices (VAT, withholding), supplier payments (cash/bank transfer from a company bank account, withholding deducted), payables summary and aging.

## B. Van stock, issue and receipt (Phase 4)

**Van locations:** when a `SALES` user is created, create `Warehouse(kind=VAN, ownerUserId=userId, name="Van - {name}", code="VAN-{n}")` and `SalesProfile`. Van stock is ordinary `StockBatch` rows at that location (same batch/expiry/cost as the source batch).

**Pages (staff):** `/inventory/issues` (list, filters: status, rep, warehouse, date), `/inventory/issues/new`, `/inventory/issues/[id]`, `/inventory/requests` (rep requests), `/inventory/returns`, `/inventory/returns/[id]`, `/inventory/van-stock` (Sales Rep's own products and quantities; ADMIN/STORE_KEEPER/ACCOUNTANT view the cross-rep stock overview).

**Flow 1 — Issue (store keeper pushes)**

1. STORE_KEEPER (or ADMIN) creates an issue: pick source warehouse, rep, product + batch (FEFO suggested, editable), quantities (any packaging unit, converted to base). A pending stock request can be processed from the Issues table; its rep and requested lines are prefilled and fixed, while the source warehouse is selected by the issuer.
2. **Approve and dispatch** (store keeper approval): in one transaction, `ISSUE_OUT` movements decrease warehouse batches (warehouse stock updates now); issue becomes `PENDING_RECEIPT`; **Issue Note PDF** (with signature lines); the rep is notified in-app (bell) and by email.
3. **Rep confirms receipt** at `/inventory/issues/[id]`: enter the received quantity per line (default = issued). If all equal: `RECEIVED`, `ISSUE_IN` movements credit the **van** batches. If any differ: status `DISCREPANCY`; van is credited only the received quantities; the difference stays "unresolved".
4. **Discrepancy handling** (STORE_KEEPER or ADMIN): per line choose `RETURNED_TO_WAREHOUSE` (stock goes back to the source batch: `ADJUSTMENT_IN`), `WRITTEN_OFF` (`WRITE_OFF_DAMAGED`, reason) or `ACCEPTED` (rep's count accepted; difference treated as warehouse count correction). Creates a `DiscrepancyRecord` (recorded only). Issue becomes `RESOLVED`.
5. A rep can request multiple products with quantities from the Issues tab. The request remains `PENDING` until a STORE_KEEPER or ADMIN issues the requested stock, which atomically links the issue and changes the request to `CONVERTED`, or rejects it as `REJECTED`. A converted request is represented by its linked stock issue in the Issues table.

**Flow 2 — Sales from van stock:** see section D. Sales deduct van batches only.

**Flow 3 — Return (dual approval)**

1. **Rep submits** (approval 1) at `/sales/returns/new`: lists van batches to return with `declaredQty` (default all remaining), optional note. Status `SUBMITTED`. Van stock is **not yet changed**.
2. **Store keeper counts** (approval 2) at `/inventory/returns/[id]`: per line enters `goodQty`, `damagedQty`, `expiredQty` (sum must be <= declared). If sum = declared: status `COMPLETED` directly. If sum < declared: status `DISCREPANCY`; rep acknowledges at `/inventory/issues?tab=returns` (`acknowledgedAt`); then `COMPLETED`.
3. **On completion** (one transaction): van batches decrease by `declaredQty` (`RETURN_OUT`); warehouse batches increase by `goodQty` (`RETURN_IN`, same batch/expiry/cost); `damagedQty` and `expiredQty` are recorded as `WRITE_OFF_DAMAGED` / `WRITE_OFF_EXPIRED` against the warehouse (stock enters then leaves, so the ledger is complete); the missing remainder creates a `DiscrepancyRecord(type=RETURN_SHORT)`. **Return Note PDF** with signatures. Shortages are recorded only.
4. A rep cannot create a new return while another is `SUBMITTED` or `DISCREPANCY` for the same day.

**Inventory return form:** `/inventory/returns/new` lets STORE_KEEPER, ADMIN, or SYSTEM_ADMIN select a sales rep, destination warehouse, product units, and unsold quantities; SALES users can return only stock from their own van through `/sales/returns/new`. The submitted quantities are treated as good stock and, in one transaction, are removed from the van and added to the destination warehouse with `RETURN_OUT` / `RETURN_IN` movements. This form completes the return immediately; existing pending returns continue through the count-and-acknowledgement flow above.

**Flow 4 — Day close** (end of every field day, Sales submit at `/sales/day-close`; staff view at `/sales/day-closes`)

- System computes for the field day: **stock summary per product** (opening van qty, issued today, sold, returned, written off, expected on hand vs actual van qty -> variance), **cash** (cash sales + cash collections - remitted = expected cash in hand; variance after counting), bank-transfer sales (pending verification count), credit sales.
- Rep submits (`SUBMITTED`); ACCOUNTANT or SYSTEM_ADMIN approves (`APPROVED`), which locks that day's sales from voiding. Variances create `DiscrepancyRecord`s (recorded only). A rep cannot check in the next day while the previous day-close is not submitted (configurable warning for ADMIN override).
- Leftover van stock after day close may legitimately remain on the van (multi-day trips) unless the rep creates a return.

## C. Customers, sales, collections and cash (Phase 4 and 5)

**Staff pages:** `/sales` (all invoices: KPI cards, filters by channel, rep, route, payment method, verification, date range, customer; table + mobile cards), `/sales/[id]` (items, batch numbers, COGS and margin for ADMIN/ACCOUNTANT/SYSTEM_ADMIN, payment info and proof, status, **Void** action, invoice PDF), `/sales/new` (ADMIN/SYSTEM_ADMIN office sale from a warehouse), `/sales/collections` (customer payments), `/sales/remittances` (list, verify/reject by ACCOUNTANT; rejection reason; slip preview), `/sales/day-closes`.

**Sale creation service** `createSale(tx, input)` (used by van sales, office sales, and order dispatch): validates credit rules (01 section 4), runs FEFO on the selling location, creates `Sale` + `SaleItem` (with `unitCostSnapshot`), `SALE` movements, customer balance update for credit, journal entries (06), `DocumentSequence` number, idempotency key. Cash and bank transfer sales set `amountPaid = total`; credit sets `amountDue = total` and `dueDate = soldAt + creditTermsDays`. Bank transfer: proof upload required, `verification = PENDING` until the accountant verifies.

**Void:** ADMIN/ACCOUNTANT/SYSTEM_ADMIN, reason mandatory, blocked if the day close is approved or period locked; reverses movements, balance, and posts reversing journals; invoice shows VOIDED.

**Collections:** rep or accountant records a payment from a customer against invoices (section 4 of 04), cash collections add to the rep's custody, transfers need proof and accountant verification.

**Cash custody and remittance:** for each rep (and each user who collected COD cash), custody = cash sales + cash collections - verified remittances. Rep submits `CashRemittance` (bank account, amount, slip photo, reference, deposit time); ACCOUNTANT verifies (journal moves from "Cash with sales reps" to the bank account) or rejects with reason. Dashboard shows custody per rep and ageing of undeposited cash.

## D. Sales field workflows in the standard app shell

The separate Field PWA, `/field/**` route tree, install prompt, manifest, service worker, and bottom navigation have been removed. SALES users use the same authenticated dashboard shell, sidebar, and responsive page layout as other staff. `/dashboard` remains their entry point and provides field-day check-in/out, GPS status, daily sales/cash/visit metrics, pending work, today's visits, and shortcuts.

**Sales routes:** `/inventory/van-stock` is the canonical Sales Rep Van Stock page and shows only the rep's own stock. Warehouse roles see the cross-rep Van Stock Overview on the same route. Issues and Returns are managed at `/inventory/issues`, using its `?tab=issues` and `?tab=returns` tabs; the Issues tab links to `/sales/requests/new` for multi-product stock requests, and the Returns tab uses the Sales submission/count/acknowledgement workflow. `/sales/inventory` and `/sales/van-stock` redirect to `/inventory/van-stock`. Other Sales routes: `/sales/requests/new`; `/sales/returns/new`; `/sales/customers` (route customers, create customer, start visit); `/sales/visits/[id]` (record visit outcome and continue to a sale); `/sales/van-sale` (customer and product selection limited to active products with sellable stock in the rep's van, FEFO, VAT, payment, invoice sharing/download); `/sales/collections/new`; `/sales/remittances/submit`; `/sales/day-close`; `/sales/leave`; and `/sales/profile`. Stock issue receipt confirmation remains at `/inventory/issues/[id]`, and return acknowledgement is available from `/inventory/issues?tab=returns`.

The dashboard still requests location permission at check-in, creates the field day, and starts GPS tracking while the day is active. Check-out stops tracking and the day-close workflow remains available. All field actions and queries retain server-side authentication, permission, and own-user/warehouse scope checks.

## E. GPS tracking (Phase 5)

**Client (Sales dashboard):** after check-in use `navigator.geolocation.watchPosition` (high accuracy). Throttle sending: every `pingIntervalSeconds` (default 20 s) **or** when moved >= 25 m; skip fixes with accuracy > 100 m; send valid pings with `fetch` (`keepalive`) to `POST /api/tracking/ping`; request a **Screen Wake Lock** while checked in and re-acquire on `visibilitychange`; show tracking status and the privacy notice on the dashboard. No tracking outside check-in.
**Known platform limit:** browsers cannot guarantee background tracking when the dashboard is closed or the screen is locked; keep the dashboard open on screen. Do not promise otherwise.

**Server:** `POST /api/tracking/ping` (auth: SALES with ACTIVE FieldDay; Zod: lat/lng range, timestamp not in the future or older than 10 min; rate-limit per user), stores `LocationPing`, updates `FieldDay.lastPingAt` and incrementally `distanceMeters` (haversine between consecutive accepted pings; ignore jumps > 150 km/h or accuracy-noise < 10 m). `GET /api/tracking/live` (ADMIN, SYSTEM_ADMIN): per rep latest ping, status (`ONLINE` if last ping <= `staleAfterSeconds`, `STALE`, `OFFLINE/CHECKED_OUT`), distance today, current visit, cash held. `GET /api/tracking/route?userId=&date=` returns ordered pings + visits for playback.

**Retention:** cron `tracking-cleanup` deletes pings older than `retentionDays` (default 90) and auto-closes ACTIVE field days past `autoCheckoutTime` (marks `CLOSED` with note "auto").

**Admin pages `/tracking` (ADMIN, SYSTEM_ADMIN)**

- **Live view:** left panel = **list of sales reps** (avatar, name, route, status chip, last seen "12s ago", distance today, current customer, cash held); right = **Leaflet map with OpenStreetMap tiles** (tile URL from `NEXT_PUBLIC_MAP_TILE_URL`, default `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, with proper attribution) showing a marker per rep (color by status), accuracy circle, trail of the last 30 minutes, customer visit pins. Click a rep in the list to focus and open a mini card (call, view route, view day). **Real-time updates via polling** with TanStack Query `refetchInterval` (5 s when the tab is visible, paused when hidden), smooth marker movement (animate between positions). Fit-to-all button, "show offline reps" toggle, filter by route/territory. Uber-like feel: moving marker, status chips, auto-follow toggle.
- **Route playback `/tracking/[userId]?date=`:** date picker (dual calendar), polyline of the day, visit markers with times, **play/pause/speed (1x, 2x, 4x) and a time slider**, stats (total distance km, active time, stops longer than 5 min, visits count, sales count and value), export day summary to Excel/PDF.
- **Territories and routes `/settings?tab=routes`:** CRUD territories and routes, assign reps and customers (fixed assignment, no polygons).

## F. Notifications (bell + email)

Staff: new online order, payment proof pending, issue pending receipt/discrepancy, return submitted/discrepancy, remittance pending, day close submitted, overdue receivables, low stock, expiring batches, rep tracking stale > 10 min while checked in (ADMIN). Rep: issue to receive, return to acknowledge, remittance rejected.
