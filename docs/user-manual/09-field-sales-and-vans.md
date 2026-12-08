# Chapter 9: Van Stock, Field Sales, and Live Tracking

## What this page is for

This chapter shows how **Sales Reps** and **Store Keepers** work together:
1. Requesting and issuing stock to a sales van.
2. Selling to route customers from van stock (or creating an office sale).
3. Returning unsold stock, submitting cash remittances, closing the day, and watching live GPS tracking.

## 🔒 Who can do this

- **Sales** can view their own **Van Stock**, submit **Stock Requests**, confirm issue receipts, make **Van Sales**, submit **Returns**, **Remittances**, and **Day Close**.
- **Store Keeper** can issue stock to vans and count/approve van returns.
- **Accountant** can verify remittances, approve day closes, and void sales invoices if needed.
- **Admin** and **System Admin** can do all of the above, create **Office Sales**, and view **Live Tracking**.

---

## Task 1: Check van stock and request stock

1. Sign in as **Sales** and click **Inventory** (or **Van Stock**) in the left sidebar. Look at Picture 9.1.
2. To ask the warehouse for more products, click **Issues & Returns → Request Stock**.
3. Pick each **Product**, **Unit**, and **Quantity**, and type any **Notes**. Look at Picture 9.2.
4. Click **Submit Request**.

**✅ Done:** Your request is sent to the **Store Keeper** to review and issue.

![Picture 9.1: The Van Stock overview for a Sales Rep](assets/screenshots/09-field-sales-and-vans/09-01-van-stock-sales-desktop.png)
*Picture 9.1: The Van Stock overview for a Sales Rep.*

![Picture 9.2: The Request Stock form filled in](assets/screenshots/09-field-sales-and-vans/09-02-stock-request-filled-desktop.png)
*Picture 9.2: The Request Stock form filled in.*

---

## Task 2: Issue stock to a van and confirm receipt

1. **Store Keeper:** Click **Inventory → Issues & Returns**. Look at Picture 9.3.
2. Click **New Issue**, pick the **Source Warehouse**, **Sales Rep**, **Product**, **Unit**, and **Quantity**. Look at Picture 9.4.
3. Click **Create Issue**.
4. **Sales Rep:** Open **Inventory → Issues & Returns**, click **View** on the **Pending Receipt** issue. Look at Picture 9.5.
5. Count the physical cartons in your van and click **Confirm Receipt**.

**✅ Done:** The stock is added to your **Van Stock** and you can print the **Issue Note PDF**.

![Picture 9.3: The Issues & Returns list](assets/screenshots/09-field-sales-and-vans/09-03-issues-list-desktop.png)
*Picture 9.3: The Issues & Returns list.*

![Picture 9.4: The Issue Stock to Sales Rep form](assets/screenshots/09-field-sales-and-vans/09-04-new-issue-filled-desktop.png)
*Picture 9.4: The Issue Stock to Sales Rep form.*

![Picture 9.5: Sales Rep confirming receipt of issued stock](assets/screenshots/09-field-sales-and-vans/09-05-issue-confirm-sales-desktop.png)
*Picture 9.5: Sales Rep confirming receipt of issued stock.*

---

## Task 3: Add a route customer and make a Van Sale

1. Click **Customers** (or `/en/sales/customers`) to see your route customers. Look at Picture 9.6.
2. Click **New**, type **Business Name \***, **Contact Person \***, and **Phone \***, then click **Save Customer**. Look at Picture 9.7.
3. Click **Sales → New Sale** (which opens **Van Sale** for Sales Reps). Look at Picture 9.8.
4. Search and pick the **Customer**.
5. Click **Add** next to each product from your van stock.
6. Choose **Cash**, **Bank transfer**, or **Credit**.
7. Click **Complete sale**.

**✅ Done:** Stock is deducted from your van using **FEFO** and the invoice is saved. Look at Picture 9.10 for the Sales list.

![Picture 9.6: Route Customers screen](assets/screenshots/09-field-sales-and-vans/09-06-sales-customers-desktop.png)
*Picture 9.6: Route Customers screen.*

![Picture 9.7: Registering a new Field Customer](assets/screenshots/09-field-sales-and-vans/09-07-new-field-customer-desktop.png)
*Picture 9.7: Registering a new Field Customer.*

![Picture 9.8: The Van Sale screen on desktop](assets/screenshots/09-field-sales-and-vans/09-08-van-sale-desktop.png)
*Picture 9.8: The Van Sale screen on desktop.*

> **💡 Tip:** Sales Reps often use a phone in the field. Look at Picture 9.9 to see the **Van Sale** screen on a mobile phone.

![Picture 9.9: The Van Sale screen on a mobile phone](assets/screenshots/09-field-sales-and-vans/09-09-van-sale-mobile.png)
*Picture 9.9: The Van Sale screen on a mobile phone.*

![Picture 9.10: The Sales Register](assets/screenshots/09-field-sales-and-vans/09-10-sales-list-desktop.png)
*Picture 9.10: The Sales Register.*

> **🔒 Who can do this:** **Admin** and **System Admin** can also create **Office Sales** directly from a warehouse at `/en/sales/new`. Look at Picture 9.15.

![Picture 9.15: Creating an Office Sale as Admin](assets/screenshots/09-field-sales-and-vans/09-15-office-sale-desktop.png)
*Picture 9.15: Creating an Office Sale as Admin.*

---

## Task 4: Return unsold stock, submit cash, and close the day

1. **Return unsold stock:** Open **Inventory → Issues & Returns → Returns**, or `/en/sales/returns/new`. Enter quantities and submit. The **Store Keeper** counts and approves the return. Look at Picture 9.11.
2. **Submit Cash Remittance:** Click **Sales → Submit Remittance**, pick the **Bank Account**, enter the deposited **Amount**, upload the deposit slip photo, and submit for the **Accountant** to verify. Look at Picture 9.12.
3. **Day Close:** At the end of the day, click **Sales → Day Close** to review your issued, sold, returned, cash, and credit totals, then submit for approval. Look at Picture 9.13.

![Picture 9.11: Submitting a Van Return](assets/screenshots/09-field-sales-and-vans/09-11-sales-return-desktop.png)
*Picture 9.11: Submitting a Van Return.*

![Picture 9.12: Submitting a Cash Remittance](assets/screenshots/09-field-sales-and-vans/09-12-submit-remittance-desktop.png)
*Picture 9.12: Submitting a Cash Remittance.*

![Picture 9.13: The Sales Day Close screen](assets/screenshots/09-field-sales-and-vans/09-13-day-close-desktop.png)
*Picture 9.13: The Sales Day Close screen.*

---

## Task 5: Watch Live GPS Tracking

> **🔒 Who can do this:** Only **System Admin** and **Admin** can view **Live Tracking**.

1. Click **Live Tracking** in the left sidebar. Look at Picture 9.14.
2. See checked-in sales reps on the map and click any rep to view their route playback.

![Picture 9.14: Live GPS Tracking map](assets/screenshots/09-field-sales-and-vans/09-14-live-tracking-desktop.png)
*Picture 9.14: Live GPS Tracking map.*

## Common mistakes

- **Selling before confirming receipt:** You cannot sell newly issued stock until you click **Confirm Receipt** on the issue.
- **Forgetting to submit Remittance:** Cash stays in your custody until you submit a **Cash Remittance** and the **Accountant** verifies it.

## Quick summary

- **Store Keeper** issues stock to a rep's van; **Sales Rep** confirms receipt.
- **Sales Rep** sells from **Van Stock** via **Van Sale** (Cash, Bank transfer, or Credit).
- Unsold stock goes back via **Returns**; collected cash goes to the bank via **Remittances**.
- End every shift with **Day Close**; **Admins** monitor field activity on **Live Tracking**.
