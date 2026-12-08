# Chapter 3: Meet the Roles

## What this page is for

Every person in the system has a **role**. Your role controls which pages you can open and which buttons you can click. This keeps company data safe and keeps your menu simple.

## The six roles

1. **System Admin (`SYSTEM_ADMIN`)** — The top technical and business owner. Can see and do everything, including managing other System Admin accounts. Look at Picture 3.1.
2. **Admin (`ADMIN`)** — The operations manager. Can do almost everything in the business, except viewing or changing System Admin accounts. Look at Picture 3.2.
3. **Accountant (`ACCOUNTANT`)** — Manages money, supplier invoices, customer credit, bank transfer checks, expenses, payroll, and financial reports. Look at Picture 3.3.
4. **Store Keeper (`STORE_KEEPER`)** — Manages warehouse stock, receives goods from suppliers, packs online orders, and issues stock to sales vans. Look at Picture 3.4.
5. **Sales (`SALES`)** — Field sales representative. Carries van stock, visits restaurants, makes van sales, collects payments, and submits cash remittances. Look at Picture 3.5.
6. **Customer (`CUSTOMER`)** — Business buyer on the online store. Can browse products, order online, and track deliveries, but **cannot** open the staff dashboard. Look at Picture 3.6.

![Picture 3.1: The sidebar menu for System Admin](assets/screenshots/03-roles/03-01-sidebar-system-admin-desktop.png)
*Picture 3.1: The sidebar menu for System Admin.*

![Picture 3.2: The sidebar menu for Admin](assets/screenshots/03-roles/03-02-sidebar-admin-desktop.png)
*Picture 3.2: The sidebar menu for Admin.*

![Picture 3.3: The sidebar menu for Accountant](assets/screenshots/03-roles/03-03-sidebar-accountant-desktop.png)
*Picture 3.3: The sidebar menu for Accountant.*

![Picture 3.4: The sidebar menu for Store Keeper](assets/screenshots/03-roles/03-04-sidebar-store-keeper-desktop.png)
*Picture 3.4: The sidebar menu for Store Keeper.*

![Picture 3.5: The sidebar menu for Sales](assets/screenshots/03-roles/03-05-sidebar-sales-desktop.png)
*Picture 3.5: The sidebar menu for Sales.*

![Picture 3.6: The Customer account page on the online store](assets/screenshots/03-roles/03-06-customer-account-desktop.png)
*Picture 3.6: The Customer account page on the online store.*

---

## What happens if you open a blocked page?

If a role is not allowed on a page, the menu item is hidden from the sidebar. If you type the web address directly, the system blocks you and shows an **Access Restricted** screen (or sends a Customer back to their Account page). Look at Picture 3.7.

![Picture 3.7: The Access Restricted message when a Store Keeper tries to open Settings](assets/screenshots/03-roles/03-07-access-restricted-desktop.png)
*Picture 3.7: The Access Restricted message when a Store Keeper tries to open Settings.*

---

## Role Access Table

Legend: **✅ Can use** | **👁 View only** | **⛔ Hidden / Blocked**

| Area / Page | System Admin | Admin | Accountant | Store Keeper | Sales | Customer |
| --- | --- | --- | --- | --- | --- | --- |
| **Online Storefront & Cart** (`/shop`, `/checkout`) | ✅ (public view) | ✅ (public view) | ✅ (public view) | ✅ (public view) | ✅ (public view) | ✅ |
| **Customer Account** (`/account/*`) | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ✅ |
| **Dashboard** (`/dashboard`) | ✅ | ✅ | ✅ (finance) | ✅ (stock) | ✅ (field) | ⛔ |
| **Online Orders** (`/orders`) | ✅ | ✅ | ✅ (verify pay) | ✅ (dispatch/deliver) | ⛔ | ⛔ |
| **Sales & Van Sales** (`/sales/*`) | ✅ | ✅ | 👁 (+ verify/void) | ⛔ | ✅ (own van) | ⛔ |
| **Van Stock, Requests & Returns** (`/inventory/van-stock`) | ✅ | ✅ | 👁 | ✅ (approve/count) | ✅ (own van) | ⛔ |
| **Warehouse Inventory & Transfers** (`/inventory/*`) | ✅ | ✅ | 👁 (+ valuation) | ✅ (own warehouse) | ⛔ | ⛔ |
| **Products & Categories** (`/products/*`) | ✅ | ✅ | 👁 | 👁 | 👁 | ⛔ |
| **Purchasing & Suppliers** (`/purchasing/*`) | ✅ | ✅ | ✅ (invoices/pay) | ✅ (receive GRN) | ⛔ | ⛔ |
| **Customers & Credit** (`/customers/*`) | ✅ | ✅ | ✅ (credit/collect) | 👁 | ✅ (field) | ⛔ |
| **Expenses** (`/expenses`) | ✅ | ✅ | ✅ | ⛔ | ⛔ | ⛔ |
| **Staff, Attendance, Leave, Payroll** (`/staff/*`) | ✅ | ✅ (no SysAdmin) | ✅ (payroll; view HR) | ⛔ | 👁 (own leave/slip) | ⛔ |
| **Reports & Exports** (`/reports/*`) | ✅ | ✅ | ✅ (financial) | ✅ (stock only) | ✅ (own sales) | ⛔ |
| **Live GPS Tracking** (`/tracking/*`) | ✅ | ✅ | ⛔ | ⛔ | ⛔ | ⛔ |
| **Settings & Warehouses** (`/settings`, `/warehouses`) | ✅ | ✅ | 👁 (+ tax/bank) | ⛔ | ⛔ | ⛔ |

> **💡 Tip:** This table will be verified and updated as we walk through every module in Chapters 4 through 12.

## Quick summary

- Each user has one of **six roles**.
- Your sidebar only shows the pages your role is allowed to use.
- Customers use the **Online Store** and never see the staff **Dashboard**.
- Blocked pages show **Access Restricted** or redirect you safely.
