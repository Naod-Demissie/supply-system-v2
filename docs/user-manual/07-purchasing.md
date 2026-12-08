# Chapter 7: Purchasing and Suppliers

## What this page is for

This chapter shows you how to add **suppliers**, create **purchase orders (POs)**, receive deliveries with **goods receipts (GRNs)**, record **supplier invoices**, and check **payables**.

## 🔒 Who can do this

- **System Admin** and **Admin** can manage suppliers, POs, goods receipts, invoices, and payments.
- **Store Keeper** can view suppliers and POs, and record **Goods Receipts (GRNs)**. They cannot open **Invoices** or **Payables**.
- **Accountant** can view POs and GRNs, and manage **Supplier Invoices** and **Payables**.
- **Sales** and **Customer** cannot open **Purchasing**.

## Before you start

- Sign in as **Admin**, **System Admin**, **Store Keeper** (for receiving), or **Accountant** (for invoices).
- Make sure the products you want to buy already exist in **Products** (see Chapter 5).

---

## Task 1: View and add suppliers

1. Click **Purchasing** in the left sidebar, then click the **Suppliers** tab. Look at Picture 7.1.
2. Click **Add Supplier**.
3. Type the **Supplier Name \*** (required).
4. Fill in **Contact Person**, **Phone Number**, **Email Address**, and **TIN Number (10 digits)**.
5. Set **Payment Terms (Days)** and **Address / City**, and add any supplier bank accounts. Look at Picture 7.2.
6. Click **Save Supplier**.

**✅ Done:** The new supplier is saved and ready for purchase orders.

![Picture 7.1: The Suppliers list](assets/screenshots/07-purchasing/07-01-suppliers-list-desktop.png)
*Picture 7.1: The Suppliers list.*

![Picture 7.2: The Add Supplier form filled in](assets/screenshots/07-purchasing/07-02-add-supplier-filled-desktop.png)
*Picture 7.2: The Add Supplier form filled in.*

---

## Task 2: Create and send a Purchase Order (PO)

1. Click **Purchasing → Purchase Orders**. Look at Picture 7.3.
2. Click **New Purchase Order**.
3. Pick the **Destination Warehouse \*** and **Supplier \***.
4. Under **Ordered Items**, pick the **Product \***, **Purchase Unit \***, **Quantity \***, and **Unit Cost (ETB) \***.
5. Click **Add Item** if you want more lines. Look at Picture 7.4.
6. Click **New Purchase Order** to save.
7. On the PO details page, click **Send Order** when ready, or click **Download PDF** / **Print PO**. Look at Picture 7.5.

**✅ Done:** Your PO has a unique number (such as `PO-WH-MAIN-2026-000003`) and is ready to receive.

![Picture 7.3: The Purchase Orders list](assets/screenshots/07-purchasing/07-03-purchase-orders-list-desktop.png)
*Picture 7.3: The Purchase Orders list.*

![Picture 7.4: The New Purchase Order form filled in](assets/screenshots/07-purchasing/07-04-new-po-filled-desktop.png)
*Picture 7.4: The New Purchase Order form filled in.*

![Picture 7.5: The Purchase Order details page with Send Order and PDF buttons](assets/screenshots/07-purchasing/07-05-po-detail-desktop.png)
*Picture 7.5: The Purchase Order details page with Send Order and PDF buttons.*

---

## Task 3: Receive goods (Goods Receipt / GRN)

When the supplier truck arrives, record a **Goods Receipt (GRN)** so stock enters your warehouse with a batch number and expiry date.

1. Click **Purchasing → Goods Receipts**, then click **New Goods Receipt** (or open a Sent PO and receive against it).
2. Check the **Supplier \***, **Received Date \***, and **Supplier Invoice #** (click **Generate ID** if needed).
3. For each item row, confirm **Received Qty \***, type or generate the **Batch Number \***, pick the **Expiry Date \***, and check **Cost (ETB) \***. Look at Picture 7.6.
4. Click **Confirm & Receive Stock**.

**✅ Done:** The stock is added to your warehouse batches and the GRN detail page opens with a **PDF** button. Look at Picture 7.7.

![Picture 7.6: Recording a Goods Receipt with batch number and expiry date](assets/screenshots/07-purchasing/07-06-grn-filled-desktop.png)
*Picture 7.6: Recording a Goods Receipt with batch number and expiry date.*

![Picture 7.7: The Goods Receipt detail page](assets/screenshots/07-purchasing/07-07-grn-detail-desktop.png)
*Picture 7.7: The Goods Receipt detail page.*

> **⚠️ Careful:** Always check the physical expiry date on the boxes before clicking **Confirm & Receive Stock**.

---

## Task 4: Record supplier invoices and check payables

> **🔒 Who can do this:** Only **System Admin**, **Admin**, and **Accountant** can open **Invoices** and **Payables**.

1. Click **Purchasing → Invoices**.
2. Click **New Invoice**.
3. Pick the **Supplier \***, type or generate the **Invoice Number \***, check dates, and type **Invoice Amount (ETB) \***. Look at Picture 7.8.
4. Click **Save**. Look at Picture 7.9.
5. Click **Purchasing → Payables** to see how much money is owed to each supplier and when it is due. Look at Picture 7.10.

![Picture 7.8: The New Supplier Invoice dialog filled in](assets/screenshots/07-purchasing/07-08-new-supplier-invoice-desktop.png)
*Picture 7.8: The New Supplier Invoice dialog filled in.*

![Picture 7.9: The Supplier Invoices screen](assets/screenshots/07-purchasing/07-09-supplier-invoices-list-desktop.png)
*Picture 7.9: The Supplier Invoices screen.*

![Picture 7.10: The Supplier Payables aging view](assets/screenshots/07-purchasing/07-10-payables-desktop.png)
*Picture 7.10: The Supplier Payables aging view.*

## Common mistakes

- **Skipping the batch or expiry date on a GRN:** Every food batch must have a **Batch Number** and future **Expiry Date** before you can save.
- **Receiving without checking quantity:** If only part of a PO arrives, enter the exact **Received Qty** that arrived today.

## Quick summary

- Add suppliers under **Purchasing → Suppliers**.
- Create and send **Purchase Orders** before goods arrive.
- Record **Goods Receipts (GRNs)** when deliveries arrive to add stock batches.
- **Accountants** and **Admins** track **Supplier Invoices** and **Payables**.
