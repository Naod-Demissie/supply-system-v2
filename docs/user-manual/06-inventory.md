# Chapter 6: Warehouse Inventory and Transfers

## What this page is for

This chapter shows you how to check warehouse stock, record opening stock, adjust counts, write off damaged food, watch expiry dates, and transfer stock between warehouses.

## 🔒 Who can do this

- **System Admin**, **Admin**, and **Store Keeper** can manage warehouse stock and transfers.
- **Accountant** can view inventory and stock valuation (read-only).
- **Sales** and **Customer** cannot open **Warehouse Inventory**.

## Before you start

- Sign in as **Store Keeper**, **Admin**, or **System Admin**.
- Make sure the product already exists in **Products** (see Chapter 5).

---

## Task 1: Check warehouse stock

1. Click **Inventory** in the left sidebar. Look at Picture 6.1.
2. Look at the four summary cards at the top:
   - **Warehouse Inventory Valuation** (total cost value in ETB)
   - **Tracked Products**
   - **Low-stock products**
   - **Expired / Expiring**
3. Use the search box, **Category**, or **Stock Status** filters to find an item.
4. Click any product row to open its **batch** list and movement history. Look at Picture 6.4.

![Picture 6.1: The Warehouse Inventory overview](assets/screenshots/06-inventory/06-01-inventory-overview-desktop.png)
*Picture 6.1: The Warehouse Inventory overview.*

![Picture 6.4: Product batch and movement history](assets/screenshots/06-inventory/06-04-product-batches-desktop.png)
*Picture 6.4: Product batch and movement history.*

> **💡 Tip:** On a mobile phone, the inventory table switches to easy-to-read cards. Look at Picture 6.2.

![Picture 6.2: Warehouse Inventory on a mobile phone](assets/screenshots/06-inventory/06-02-inventory-overview-mobile.png)
*Picture 6.2: Warehouse Inventory on a mobile phone.*

---

## Task 2: Record opening stock

Use **Receive Opening Stock** when you add starting stock that did not come from a purchase order.

1. On **Warehouse Inventory**, click **Receive Opening Stock**.
2. Pick the **Product \*** and **Packaging Unit \***.
3. Type the **Quantity Received \***.
4. Type the **Batch / Lot Number \***, or click **Generate ID**.
5. Click **Expiry Date \*** and pick the date on the calendar.
6. Type the **Unit Purchase Cost (ETB) \***. Look at Picture 6.3.
7. Click **Receive Stock**.

**✅ Done:** The new batch is added to your warehouse and opens on the product's batch page.

![Picture 6.3: The Receive Opening Stock form filled in](assets/screenshots/06-inventory/06-03-opening-stock-filled-desktop.png)
*Picture 6.3: The Receive Opening Stock form filled in.*

> **💡 Tip:** For goods bought from a supplier, use **Purchasing → Goods Receipts** (see Chapter 7). Look at Picture 6.5.

![Picture 6.5: Receiving goods from a supplier](assets/screenshots/06-inventory/06-05-direct-receive-desktop.png)
*Picture 6.5: Receiving goods from a supplier.*

---

## Task 3: Adjust stock up or down

Use **Adjust Stock** when a physical count finds extra or missing units.

1. On **Warehouse Inventory**, click **Adjust Stock**.
2. Pick the **Product \*** and **Batch Number \***.
3. Pick **Adjustment Direction \*** (**Stock Increase (+)** or **Stock Decrease (-)**).
4. Type the **Quantity \*** in base units.
5. Pick a **Reason \*** and type a short note. Look at Picture 6.6.
6. Click **Review & Apply Adjustment**, check the summary, and click **Confirm**.

**✅ Done:** The batch balance updates right away and writes a movement record.

![Picture 6.6: The Stock Adjustment form filled in](assets/screenshots/06-inventory/06-06-adjust-stock-desktop.png)
*Picture 6.6: The Stock Adjustment form filled in.*

---

## Task 4: Write off damaged or expired stock

Use **Write-Off** to remove spoiled, broken, or expired items from sellable stock.

1. On **Warehouse Inventory**, click **Write-Off**.
2. Pick the **Product \*** and **Batch to Write Off \***.
3. Pick the **Write-Off Category \*** (for example, **Expired Batch Disposal** or **Damaged Stock**).
4. Type the **Quantity to Remove \*** and a short **Disposal Reason / Reference**. Look at Picture 6.7.
5. Click **Confirm Write-Off**.

**⚠️ Careful:** A write-off reduces your stock and records a loss. Always double-check the batch and quantity first.

![Picture 6.7: The Stock Write-Off form](assets/screenshots/06-inventory/06-07-write-off-desktop.png)
*Picture 6.7: The Stock Write-Off form.*

---

## Task 5: Watch low stock, expiry, and physical counts

Use the tabs under **Inventory** to stay ahead of problems:
- **Low Stock Monitor** — Shows products running low or out of stock. Look at Picture 6.8.
- **Expiry Monitor** — Shows batches that are expired or expiring soon. Look at Picture 6.9.
- **Physical Stock Count** — Lets you start and record a full shelf count. Look at Picture 6.10.

![Picture 6.8: The Low Stock Monitor](assets/screenshots/06-inventory/06-08-low-stock-desktop.png)
*Picture 6.8: The Low Stock Monitor.*

![Picture 6.9: The Expiry Monitor](assets/screenshots/06-inventory/06-09-expiry-monitor-desktop.png)
*Picture 6.9: The Expiry Monitor.*

![Picture 6.10: The Physical Stock Count list](assets/screenshots/06-inventory/06-10-stock-counts-desktop.png)
*Picture 6.10: The Physical Stock Count list.*

---

## Task 6: Transfer stock between warehouses

1. Click **Inventory → Transfers**. Look at Picture 6.11.
2. Click **New Transfer**.
3. Pick the **Destination Warehouse (Target) \*** and type **Transfer Notes / Reason**.
4. Pick a **Product**, **Batch**, and **Quantity**, then click **Add Line**. Look at Picture 6.12.
5. Click **Dispatch Stock Transfer**.
6. On the transfer details page, click **PDF** or **Print Waybill** to print the waybill. Look at Picture 6.13.

**✅ Done:** Stock leaves the origin warehouse and shows as **In Transit** until the destination warehouse receives it.

![Picture 6.11: The Stock Transfers list](assets/screenshots/06-inventory/06-11-transfers-list-desktop.png)
*Picture 6.11: The Stock Transfers list.*

![Picture 6.12: The New Inter-Warehouse Stock Transfer form](assets/screenshots/06-inventory/06-12-new-transfer-filled-desktop.png)
*Picture 6.12: The New Inter-Warehouse Stock Transfer form.*

![Picture 6.13: Transfer Details showing In Transit status and Waybill PDF link](assets/screenshots/06-inventory/06-13-transfer-detail-desktop.png)
*Picture 6.13: Transfer Details showing In Transit status and Waybill PDF link.*

## Common mistakes

- **Using Opening Stock for supplier deliveries:** Always use **Purchasing → Goods Receipts** when buying from a supplier so supplier bills stay accurate.
- **Wrong batch:** Always match the **Batch Number** on the physical carton before adjusting or writing off stock.

## Quick summary

- **Inventory** tracks every product by **batch** and **expiry date**.
- Use **Receive Opening Stock** for starting stock, **Adjust Stock** for count differences, and **Write-Off** for damaged or expired goods.
- Check **Low Stock Monitor** and **Expiry Monitor** every day.
- Use **Transfers** to move stock between physical warehouses and print a **Waybill PDF**.
