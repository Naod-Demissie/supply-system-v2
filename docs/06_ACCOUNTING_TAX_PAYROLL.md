# 06 — Accounting, Tax and Payroll (Phase 6)

**Philosophy:** the business wants *simple bookkeeping*. Under the hood use a small automatic double-entry ledger (so VAT, profit, receivables, payables and bank balances are always consistent), but expose **friendly screens**, not a full accountant's toolkit. **No trial balance page, no manual-journal-heavy UI, no fixed assets, no multi-currency.** ACCOUNTANT, ADMIN, and SYSTEM_ADMIN have full accounting access. Reuse the pharmacy table, filter, KPI-card and form patterns.

**Rule:** every posting happens inside the same DB transaction as the business event, via `postJournal(tx, {date, memo, sourceType, sourceId, lines})`, which asserts `sum(debit) = sum(credit)`, rejects locked periods, and assigns a `JV` number. Reversals (voids) post mirror entries with `reversalOfId`.

## 1. Chart of accounts (seed; editable names, system accounts protected by `systemKey`)

| Code | Name | Type | systemKey |
|---|---|---|---|
| 1010 | Cash on Hand | ASSET | `CASH_ON_HAND` |
| 1020 | Cash with Sales Reps (custody) | ASSET | `CASH_WITH_REPS` |
| 1100 | Bank accounts (one child account per `BankAccount`) | ASSET | `BANK_PARENT` |
| 1200 | Accounts Receivable | ASSET | `AR` |
| 1210 | Withholding Tax Receivable (customers withheld) | ASSET | `WHT_RECEIVABLE` |
| 1300 | Inventory | ASSET | `INVENTORY` |
| 1400 | VAT Input (Receivable) | ASSET | `VAT_INPUT` |
| 2010 | Accounts Payable | LIABILITY | `AP` |
| 2100 | VAT Output (Payable) | LIABILITY | `VAT_OUTPUT` |
| 2110 | Withholding Tax Payable (we withheld) | LIABILITY | `WHT_PAYABLE` |
| 2200 | Salaries Payable | LIABILITY | `SALARIES_PAYABLE` |
| 2210 | Income Tax Payable (employees) | LIABILITY | `PAYE_PAYABLE` |
| 2220 | Pension Payable | LIABILITY | `PENSION_PAYABLE` |
| 3010 | Owner's Capital | EQUITY | `CAPITAL` |
| 3100 | Retained Earnings | EQUITY | `RETAINED_EARNINGS` |
| 4010 | Sales Revenue | REVENUE | `SALES` |
| 4020 | Delivery Fee Income | REVENUE | `DELIVERY_INCOME` |
| 5010 | Cost of Goods Sold | COGS | `COGS` |
| 5020 | Inventory Loss (write-offs, shortages) | EXPENSE | `INVENTORY_LOSS` |
| 6010 | Salaries and Allowances | EXPENSE | `SALARY_EXPENSE` |
| 6020 | Employer Pension Contribution | EXPENSE | `PENSION_EXPENSE` |
| 6030 | Sales Commission | EXPENSE | `COMMISSION_EXPENSE` |
| 6040 | Bad Debt Expense | EXPENSE | `BAD_DEBT` |
| 6100+ | Expense types (Rent, Fuel, Utilities, Transport, Marketing, Bank Charges, Other...) | EXPENSE | per `ExpenseType.accountId` |

Creating a `BankAccount` auto-creates its child GL account. Petty cash is a `BankAccount(type=PETTY_CASH)`.

## 2. Auto-posting rules (implement as small functions with unit tests)

| Event | Debit | Credit |
|---|---|---|
| Sale, cash (paid) | Cash with Reps (rep sale) or Cash on Hand (office) = total | Sales Revenue = subtotal; Delivery Fee Income = fee; VAT Output = VAT |
| Sale, bank transfer | Bank account (clearing until verified is not needed: post to the chosen bank account; unverified proofs are flagged in reports) = total | same credits |
| Sale, credit | Accounts Receivable = total (customer-tagged line) | same credits |
| Every sale (COGS) | COGS = sum(qty x unitCostSnapshot) | Inventory |
| Customer payment (cash) | Cash with Reps | Accounts Receivable |
| Customer payment (bank) | Bank account | Accounts Receivable |
| Customer withholding on payment | WHT Receivable | Accounts Receivable (plus a `WithholdingRecord(direction=CUSTOMER)`) |
| Cash remittance verified | Bank account | Cash with Reps |
| Goods receipt | stock only (no journal) | |
| Supplier invoice recorded | Inventory (net) + VAT Input | Accounts Payable |
| Supplier payment | Accounts Payable (gross) | Bank/Cash (net) + WHT Payable (withheld) |
| Expense (paid) | Expense account (net) + VAT Input | Bank / Petty cash / Cash on Hand |
| Stock write-off, adjustment out, count loss, discrepancy write-off | Inventory Loss | Inventory |
| Stock adjustment in / count gain | Inventory | Inventory Loss |
| Bad-debt write-off | Bad Debt Expense | Accounts Receivable |
| Payroll slip SUBMITTED | Salaries and Allowances (gross incl. allowances) + Commission + Employer Pension | Salaries Payable (net) + Income Tax Payable + Pension Payable (employee + employer) |
| Payroll slip PAID | Salaries Payable | Bank / Cash |
| Bank charge, bank transfer between own accounts | Expense / destination bank | source bank |
| Sale void / supplier payment reversal | mirror of original | |

Notes: stock valuation reports come from stock batches; the GL Inventory account is an accounting view that should match when all supplier invoices are recorded (show a "stock vs ledger" diff card to the accountant).

## 3. Pages `/[locale]/(app)/accounting`

1. **Overview:** KPI cards (cash and bank balance, receivables, payables, VAT payable this period, withholding payable, month profit), cash-flow mini chart, unverified bank proofs, undeposited rep cash, overdue invoices.
2. **Bank and cash accounts:** list with book balances; create/edit accounts (bank, petty cash, "show on storefront" for bank-transfer instructions); account detail = **bank book** (transactions with filters, running balance, reconciled flag); manual entries: deposit, withdrawal, transfer between accounts, bank fee (each posts a journal).
3. **Bank reconciliation:** choose account and statement date + ending balance; checklist of unreconciled transactions with tick-to-clear; live "difference" = statement balance - cleared book balance; **Finish** only when the difference is 0 (or with a recorded adjustment entry); history list of completed reconciliations (read-only, PDF export).
4. **Receivables:** AR aging buckets (current, 1-30, 31-60, 61-90, 90+) per customer, filters (route, rep), drill into **customer statement** (PDF/Excel), overdue list, reminders (send email now), bad-debt write-off.
5. **Payables:** AP aging per supplier, due dates, record payment (with withholding rule), supplier statement.
6. **Cash and remittances:** custody per rep, pending remittance verification queue, deposit history.
7. **Taxes:** (a) **VAT:** per period output VAT (sales) vs input VAT (invoices, expenses) and net payable, with the invoice lists behind each figure, Excel/PDF export; (b) **Withholding:** two tabs, *We withheld from suppliers* (payable to ERCA, mark remitted with reference) and *Customers withheld from us* (tax credit with certificate numbers).
8. **Ledger and journal (read-mostly):** account ledger with filters; journal list with source links; **manual journal entry** limited to SYSTEM_ADMIN/ADMIN/ACCOUNTANT with mandatory memo (kept minimal, balanced, period-lock aware).
9. **Profit and loss** (monthly/period, by Ethiopian or Gregorian range) and **cash book**. (No trial balance.)
10. **Fiscal years and periods:** configurable start (Settings `fiscalYearStartEthMonth/Day`, default **Hamle 1**, year ends Sene 30); generate monthly periods (Ethiopian months incl. Pagume), **lock/unlock periods** (SYSTEM_ADMIN/ADMIN), closing a year carries net result into Retained Earnings (simple entry). Posting into a locked period is rejected everywhere.

## 4. Tax rules (all rates configurable in Settings; seed defaults; **have the company's accountant confirm them before go-live**, mention this in the README)

- **VAT:** 15% (Setting `vatRate`). Per-product `vatApplicable`. `pricesIncludeVat` default false (B2B). Rounding to 2 decimals per line, totals sum of lines.
- **Withholding on purchases (we are the agent):** if `isWithholdingAgent` is on, supplier payments for goods at or above `withholdingThreshold` (default ETB 10,000 per payment/invoice) withhold `withholdingRateGoods` (default 2%) of the VAT-exclusive amount; suppliers without a TIN use `withholdingRateNoTin` (default 30%); suppliers flagged `isWithholdingExempt` are skipped. The payment screen previews the withheld amount (editable by ACCOUNTANT with a reason) and creates a `WithholdingRecord`.
- **Withholding by customers:** if a customer has `isWithholdingAgent`, the collection screen offers the withheld amount and certificate number; the invoice is settled by cash + withholding.
- Document the above in `DECISIONS_LOG.md` as defaults, not legal advice.

## 5. Payroll (extend pharmacy payroll; SYSTEM_ADMIN, ADMIN, and ACCOUNTANT)
- Monthly slip per employee (reuse pharmacy attendance/leave and unpaid-day logic): `grossPay = basicSalary + allowances + commission`; `unpaidDayDeduction = basic / payrollDaysBasis * unpaidDays` (as in the pharmacy).
- **Pension:** employee `pensionEmployeeRate` (default 7%) and employer `pensionEmployerRate` (default 11%) on basic salary.
- **Employment income tax:** progressive brackets from `TaxBracket` using the "rate and fixed deduction" method: `tax = taxable * rate - deduction`. Seed default brackets (monthly ETB): 0-600: 0%/0; 601-1,650: 10%/60; 1,651-3,200: 15%/142.50; 3,201-5,250: 20%/302.50; 5,251-7,800: 25%/565; 7,801-10,900: 30%/955; over 10,900: 35%/1,500. **These are the long-standing defaults; verify against current legislation and expose them in Settings -> Payroll.** `pensionDeductibleFromTax` (default false) decides whether employee pension reduces the taxable amount.
- **Commission (optional):** when `commissionEnabled`, each month compute per sales rep: `rate x (net sales amount excl. VAT or collections, per commissionBasis)` using the rep's `SalesProfile.commissionRate` or the default; voided sales excluded; added to the slip as a separate line (editable by ACCOUNTANT before submit).
- `netPay = grossPay - unpaidDayDeduction - incomeTax - pensionEmployee - otherDeductions`.
- Workflow unchanged: Draft -> Review -> **Submit** (locks attendance; posts journal) -> **Paid** (records bank/cash used; posts journal). Bilingual (en/am) payslip PDF with all lines. Other staff roles cannot see pay fields. No loans/advances module (keep simple; "other deductions" free-form line).
