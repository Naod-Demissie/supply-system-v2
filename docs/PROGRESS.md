# Progress

## Sales summary and cash reconciliation

- The daily sales summary now opens a selected date in a dedicated detail view with a back control, four totals, tabbed tables, and a shared detail filter; the overview remains a date-filtered daily table.
- End-of-day reconciliation now shows per-rep totals and circular profile photos, with a rep filter and a create dialog containing automatically calculated cash, bank-account/Telebirr, and credit cards.
- Added server-side validation, rep ownership and warehouse checks, duplicate protection, and a `SalesCashReconciliation` snapshot model with a migration. Sales reps can create their own records; Admin and System Admin can create for any active sales rep.
- Validation: VS Code diagnostics report no errors in the changed TypeScript or Prisma schema. The migration is not applied; Prisma validation, lint, typecheck, tests, production build, and browser preview remain unverified because the local command runner did not return executable output.

## Generate buttons for human-entered identifiers

- Added optional secure-random ID generation for inventory batch numbers, supplier invoice references, and warehouse codes, using readable prefixes and an alphabet that omits visually ambiguous characters.
- Added the buttons to goods receipts (desktop and mobile), opening stock, supplier invoice entry, warehouse setup, and warehouse create/edit forms. Existing document numbers continue to use sequential `DocumentSequence` numbering.
- Added focused identifier-format tests and English/Amharic labels. Amharic copy is machine-drafted and needs review (`TODO-REVIEW`).

## Calendar today-highlight consistency

- Replaced the orange accent highlight with a soft primary-color highlight for today's date across Gregorian and Ethiopian single-date/range pickers and the year/month navigation picker.

## Multi-product Sales stock requests

- Added a responsive multi-product Sales Rep request form using the same product-row layout as stock issues, and moved its entry point to the Issues tab.
- Added pending request rows to the shared Issues table for Sales Reps and warehouse request managers. Store Keeper/Admin can create a linked issue from a request or reject it; issuing converts the request transactionally, and the linked issue then represents it in the table.
- Removed the request and return actions from the Van Stock overview.
- Added server-side validation for active requested products, product-unit ownership, and exact request-to-issue fulfillment; request visibility is limited to the Sales Rep's own requests or request managers.
- Amharic stock-request strings are machine-drafted and need review (`TODO-REVIEW`).
- Validation: focused field-workflow tests (8 passed), affected-file ESLint, TypeScript, production build, locale JSON syntax checks, and `git diff --check` passed.

## Online customer order persistence

- Fixed customer storefront actions: they now authenticate customer accounts without redirecting them to the account page, while still rejecting inactive accounts and non-customer roles.
- Added explicit transaction wait/timeout limits to online order creation and fulfillment transitions; checkout now reports unexpected placement failures and keeps the cart.
- Playwright verified registration, COD checkout with stocked Tena Pure Sunflower Oil 5L, customer order history, Admin Online Orders, confirmation, FEFO dispatch, and COD delivery. The order reached `DELIVERED`; one base unit was deducted and the sale was marked paid.
- Sales Rep access to `/orders` remains restricted by the existing `order:read` permission. Amharic checkout-error copy is machine-drafted and needs review (`TODO-REVIEW`).

## Sales invoice PDF theme

- Updated the A4 sales invoice accent colors to use the configured reddish brand primary.

## Hiding Sales tabs on sale details

- Hid the Sales section tab bar on individual `/sales/[id]` detail pages while keeping it on the Sales register and other Sales workflows.

## Storefront date picker and online-order table controls

- Replaced the checkout preferred-delivery native date input with the shared date picker, which follows the user's Ethiopian/Gregorian calendar preference.
- Connected online-order list pagination to the standard page-size and navigation controls.
- Added server-side sorting for order number, customer, warehouse, payment method, status, and total; sorting and filters retain URL state and reset to the first page when changed.
- Removed the registration phone input's `h-8` override so its standard 44px component height is retained.

## Playwright issue remediation

- Fixed locale-prefix routing so `/en/login` loads without redirect loops and updated the routing configuration to require explicit locale prefixes.
- Added the missing `sales.credit` translation to English and Amharic locale files.
- Serialized payroll page data through the shared Client Component boundary and confirmed the payroll route renders slips without Prisma.Decimal transfer errors.
- Corrected CUSTOMER redirects to explicit `/en` account/login paths.
- Updated legacy Sales inventory and leave redirects to use the next-intl navigation helper for locale-safe redirects.
- Rendered the legacy `/sales/inventory` and `/sales/van-stock` routes directly from the canonical Van Stock page, removing redirect/no-response navigation failures.
- QA cleanup removed temporary warehouse, supplier, and category records created during browser testing.
- Validation: TypeScript and locale JSON syntax passed. Focused RBAC validation passed CUSTOMER, SYSTEM_ADMIN, and ADMIN cases; SALES route coverage has one remaining redirect/navigation assertion to verify.

## Stock return dual approval

- Completed the normal Sales return workflow: Sales submit, Store Keeper count, and Sales acknowledge shortages.
- Exact Store Keeper counts now complete the return immediately and perform the stock movements atomically.
- Partial counts set `DISCREPANCY`; the assigned Sales Rep can acknowledge the count from the Returns tab, then the stock movements and shortage record are completed atomically.
- Damaged and expired counts record warehouse `RETURN_IN` movements followed by the corresponding write-off movement.
- The separate inventory immediate-return form remains available for warehouse roles.
- Added Sales acknowledgement controls and locale strings. Amharic copy is machine-drafted and needs review (`TODO-REVIEW`).

## Sales and inventory route consistency

- Made `/inventory/van-stock` show Sales Reps only their van stock and stock actions. Issues and Returns remain available from the shared `/inventory/issues` tabs, matching Admin and Store Keeper routes.
- Updated the Sales inventory navigation to include the canonical Van Stock and Issues & Returns routes; legacy `/sales/inventory` links now resolve back to `/inventory/van-stock`.
- Standardized Sales tab styling to match Inventory navigation while preserving a single visible tab bar per Sales route.
- Routed Sales Rep "New Sale" actions to `/sales/van-sale`, made the office-sale page redirect Sales Rep sessions to the van-sale flow, and rejected office-sale action submissions from Sales Reps. The van-sale product list is sourced from active, non-expired products with positive stock in that rep's van; cart selection avoids duplicate product lines. Amharic restriction copy is machine-drafted (`TODO-REVIEW`).
- Updated route guidance in `docs/05_WAREHOUSE_FIELD_SALES_GPS.md`.
- Validation: production build, TypeScript, full ESLint, locale JSON checks, `git diff --check`, and focused navigation/RBAC tests (10/10) passed. ESLint reports 15 existing warnings. End-to-end tests were not run.

## Role access and leave-type administration

- Enabled full CRUD permissions for `ADMIN`; `SYSTEM_ADMIN` remains the protected system role. Admins can manage all other accounts but cannot view or modify System Admin accounts.
- Renamed the role enum and all current code, seed, locale, test, and documentation references from `SUPER_ADMIN` to `SYSTEM_ADMIN`; added a PostgreSQL enum-rename migration.
- Kept System Admin accounts out of employee, staff, attendance, leave, and payroll results, including the staff directory for Admin users.
- Leave types were already modeled and implemented using the pharmacy reference pattern; enabled Admins alongside System Admin for leave-type creation, editing, and activation/deactivation.
- Amharic System Admin wording is machine-drafted and needs review (`TODO-REVIEW`).
- Migration created but not applied to the configured database in this work session.
- Validation: Prisma client generation, TypeScript, ESLint, production build, and `git diff --check` passed. Focused RBAC/purchasing tests passed (41/41). Full Vitest had 187/189 pass; the two failures are existing database-backed inventory invariants for inconsistent `B-E2E` batch/movement data (`tests/invariants.test.ts`).
- End-to-end tests were not run; the database migration was not applied.

## Phase 4 — Warehouse-to-field workflows

### Issues and returns inventory interface

- Added combined Issues and Returns tabs with date filtering and permission-aware actions.
- Added issue and return icons to the tab switcher, matching the Expenses tabs.
- Added multi-product issue creation with unit conversion and available-stock display.
- Added a staff return form page with unit conversion that transfers unsold stock from the selected van to the destination warehouse in one transaction.
- Inventory return forms now prepopulate one row per stocked product for the selected rep, with quantities aggregated across batches and filled to the available base-unit stock; quantities remain editable.
- Reused the standard inventory summary cards above the Issues/Returns tabs and Van Stock overview, backed by the active warehouse summary and existing stock-read permissions.
- Moved issue creation to its own page and kept return creation on its separate page; both use a back link and divider header to return to the corresponding table tab.
- Added Store Keeper dashboard shortcuts and retained the rep-submitted return-count workflow.
- Removed the issue shortcut from the inventory overview.
- Removed the duplicate back link from the staff edit page and made white outline buttons consistently use a visible reddish border with a distinct hover state.
- Added schema tests for multi-line issue/return forms and duplicate return-count rows.
- Validation: focused workflow tests (3 passed), ESLint, TypeScript, production build, and `git diff --check` passed. ESLint reports 15 existing warnings outside this change; `pnpm` is unavailable in the environment, so npm scripts were used.
- Return prefill follow-up validation: focused field-workflow tests (4 passed), affected-file ESLint, TypeScript, locale JSON checks, production build, and `git diff --check` passed.
- Inventory summary cards follow-up validation: TypeScript, affected-file ESLint, 8 focused workflow/RBAC tests, production build, and `git diff --check` passed.
- The full Vitest suite has two existing inventory invariant failures involving inconsistent `B-E2E` stock and movement data; see `tests/invariants.test.ts`.
- Amharic workflow translations, including the return-stock prefill copy, are machine-drafted and need review (`TODO-REVIEW`).

## Sales dashboard and responsive catalog/inventory

- Sales users now land on the standard staff dashboard; staff entry links target `/dashboard`, and Sales users are redirected from `/field`.
- The standard Sales dashboard retains check-in/out, GPS tracking, field-day metrics, customer visits, pending work, and workflow shortcuts.
- Added the shared inventory section tab switcher to Van Stock Overview so the existing Van Stock tab is visible and active on that page.
- Van Stock Overview, the Sales Van Stock tab, and issue/return list summaries now combine batches into one product entry with summed base-unit quantities; batch-level receipt and return-condition controls remain intact.
- Product and branch-inventory views hide view selectors on mobile and show image cards; inventory summaries now include product images.
- Added the primary product thumbnail (with the inventory-style placeholder when no image exists) to each row in the desktop products table.
- Product-detail packaging/pricing, warehouse override, and price-history tables use card layouts on mobile.
- Product table follow-up validation: TypeScript, affected-file ESLint, and production build passed.
- Validation: TypeScript and the production build passed. Full Vitest run still has the two existing stock/movement invariant failures noted above.
- Amharic Sales dashboard labels are machine-drafted and need review (`TODO-REVIEW`).

## Customer account ledger

- Standardized the ledger filters, search, desktop table, mobile cards, and pagination to match the Credit Accounts list; search covers reference, description, transaction type, and formatted date.
- Added localized English and Amharic search/no-results messages; Amharic copy is machine-drafted and needs review (`TODO-REVIEW`).
- Validation: full ESLint, TypeScript, production build, locale JSON syntax checks, and `git diff --check` passed. ESLint reports 15 existing warnings.

## Sales workflows in the standard dashboard

- Migrated field workflows into authenticated `/sales/*` routes and standard app navigation; issue receipt confirmation remains in the inventory issue detail flow.
- Removed the legacy `/field/**` route tree, field-specific shell, PWA manifest, service worker, and PWA icons.
- Localized the new Sales navigation labels and route headers in the configured English and Amharic locales.
- Added the Leave tab to the profile with the existing leave balances/history and Apply for Leave workflow; `/sales/leave` now redirects there.
- Removed Sales Profile, My Leave, Route Customers, and Van Sales from the Sales tabs; the Sales Rep inventory has its own sidebar entry while warehouse Inventory retains the Van Stock tab.
- Renamed the Sales-only sidebar entry to Inventory. The shared `/inventory/van-stock` route shows the signed-in rep's own stock and stock actions, while warehouse roles retain the all-vans overview; Issues and Returns use `/inventory/issues`.
- The Sales Rep sidebar routes Van Stock to `/inventory/van-stock`; `/sales/inventory` and `/sales/van-stock` redirect to the canonical route.
- Sales Inventory follow-up validation: ESLint, TypeScript, production build, and `git diff --check` passed; ESLint reports 15 existing warnings.
- Moved the Sales navigation below page banners on Collections, Remittances, Day Closes, and the Sales Van Stock dashboard; standardized the Van Stock/Issues/Returns tab styling.
- Added modal submission forms and responsive remittance/day-close table cards; Amharic labels are machine-drafted and need review (`TODO-REVIEW`).
- Hid the Sales navigation tabs on the direct-sale form so it stands alone like the other record forms.
- Replaced raw app-boundary errors with localized, user-friendly fallback copy while keeping diagnostics in the console.
- Follow-up validation: TypeScript, affected-file ESLint, 18 focused staff/RBAC tests, locale JSON checks, and production build passed.
- Validation: `npm.cmd run lint` passed with 15 existing warnings, `npm.cmd run typecheck` passed, focused field workflow and sale-total tests passed (7 tests), and `npm.cmd run build` passed.
- Amharic workflow copy is machine-drafted and needs review (`TODO-REVIEW`).
- Amharic Sales Inventory tab labels and empty-state copy are machine-drafted and need review (`TODO-REVIEW`).
- The direct-sale form now places Cancel and Complete Sale beside the back link and aligns Estimated Subtotal to the right in the form footer.
- Corrected Sales/Collections tab active-state overlap and added sortable, responsive tables to the Sales register, Collections, and Sales Rep Van Stock/Issues/Returns tabs.
- Added the Van Stock Overview banner using the shared inventory page-header styling.
- Follow-up validation: focused sales/navigation/workflow/table tests (11 passed), TypeScript, full ESLint (0 errors; 15 existing warnings), locale JSON validation, `git diff --check`, and production build passed.
- New Amharic Van Stock overview, table-search, and collections labels are machine-drafted and need review (`TODO-REVIEW`).

## Open questions

- The repository instructions refer to `docs/12-build-phases.md`, but that file is absent. The active workflow requirements are currently documented in `docs/05_WAREHOUSE_FIELD_SALES_GPS.md`.
