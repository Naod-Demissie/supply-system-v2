# Chapter 8: Online Storefront and Orders

## What this page is for

This chapter has two parts:
1. **For Customers:** How to browse the online shop, add items to your cart, create a business account, check out, and track your orders.
2. **For Staff:** How to confirm, dispatch, and deliver online orders from the back office.

## 🔒 Who can do this

- **Customers** (and visitors) can browse the **Online Store** and manage their own **Account**, **Addresses**, and **Orders**.
- **System Admin** and **Admin** can view, confirm, and manage online orders.
- **Accountant** can view orders and verify bank transfer payment proofs.
- **Store Keeper** can **Dispatch** and **Deliver** confirmed orders.
- **Sales** cannot open back-office **Orders**.

---

## Part A: Shopping Online (For Customers)

### Task 1: Browse products and use the Cart

1. Open the website and click **Shop All Products** (or go to `/en/shop`). Look at Picture 8.1.
2. Use the search bar at the top, or filter by **Category** and **Price** on the left.
3. Click any product card to see its details, packaging sizes, and VAT info. Look at Picture 8.2.
4. Pick your packaging unit and quantity, then click **Add to Cart**.
5. The **Shopping Cart** drawer slides open on the right. Look at Picture 8.3.
6. Use **+** or **-** to change quantities, or click **Proceed to Checkout**.

![Picture 8.1: The Online Shop catalog](assets/screenshots/08-storefront-and-orders/08-01-shop-desktop.png)
*Picture 8.1: The Online Shop catalog.*

![Picture 8.2: The Product Detail page with Add to Cart](assets/screenshots/08-storefront-and-orders/08-02-product-detail-desktop.png)
*Picture 8.2: The Product Detail page with Add to Cart.*

![Picture 8.3: The right-hand Shopping Cart drawer](assets/screenshots/08-storefront-and-orders/08-03-cart-drawer-desktop.png)
*Picture 8.3: The right-hand Shopping Cart drawer.*

---

### Task 2: Create a business account and check out

1. If you do not have an account yet, click **Create an account** on the Sign In page.
2. Fill in **Business Name \***, **Business Type \***, **Contact Person \***, **Phone \***, **Email \***, **Password \***, and your **Primary Delivery Address \***. Look at Picture 8.4.
3. Click **Create Account**.
4. On the **Checkout** page:
   - Check your **Shipping Address** (or click **+ New Address**).
   - Pick **Cash on Delivery** or **Bank Transfer** (if Bank Transfer, upload your payment screenshot).
   - Optionally pick a **Preferred Delivery Date** and add an **Order Note**. Look at Picture 8.5.
5. Click **Place Order**.

**✅ Done:** Your order is placed and you see your order number (such as `SO-WH-MAIN-2026-000004`).

![Picture 8.4: The Create Business Account registration form](assets/screenshots/08-storefront-and-orders/08-04-register-filled-desktop.png)
*Picture 8.4: The Create Business Account registration form.*

![Picture 8.5: The Checkout page showing address, payment method, and Order Summary](assets/screenshots/08-storefront-and-orders/08-05-checkout-desktop.png)
*Picture 8.5: The Checkout page showing address, payment method, and Order Summary.*

---

### Task 3: Track your orders and saved addresses

1. Click **Welcome [Your Name]** in the top-right header to open your **Account**.
2. Click **Orders** to see all your past and active orders. Look at Picture 8.6.
3. Click any order to view its items, totals, and delivery status. Look at Picture 8.7.
4. Click **Addresses** to view, add, or update your delivery locations. Look at Picture 8.8.

![Picture 8.6: Customer Order History](assets/screenshots/08-storefront-and-orders/08-06-customer-orders-desktop.png)
*Picture 8.6: Customer Order History.*

![Picture 8.7: Customer Order Detail view](assets/screenshots/08-storefront-and-orders/08-07-customer-order-detail-desktop.png)
*Picture 8.7: Customer Order Detail view.*

![Picture 8.8: Saved Shipping Addresses](assets/screenshots/08-storefront-and-orders/08-08-customer-addresses-desktop.png)
*Picture 8.8: Saved Shipping Addresses.*

---

## Part B: Fulfilling Online Orders (For Staff)

### Task 4: Confirm, dispatch, and deliver an order

1. Sign in as **Admin** or **Store Keeper** and click **Orders** in the left sidebar. Look at Picture 8.9.
2. Click a **Pending** order to open it. Look at Picture 8.10.
3. **Admin / System Admin:** Check the **Fulfillment Warehouse** and **Confirmed** quantities, then click **Confirm Order**.
   - If the customer paid by **Bank Transfer**, an **Accountant** or **Admin** verifies the payment screenshot first.
4. **Store Keeper / Admin:** Open the **Confirmed** order, click **Delivery Note PDF** to print the packing slip, and click **Dispatch Order**. Look at Picture 8.11 and Picture 8.12.
5. **Store Keeper / Admin:** When the driver delivers the food and collects any cash, click **Mark Delivered**.

**✅ Done:** Stock is deducted automatically using **FEFO** (earliest expiry first), and the order status becomes **Delivered**.

![Picture 8.9: Back-office Online Orders list](assets/screenshots/08-storefront-and-orders/08-09-backoffice-orders-list-desktop.png)
*Picture 8.9: Back-office Online Orders list.*

![Picture 8.10: Pending online order ready for Admin confirmation](assets/screenshots/08-storefront-and-orders/08-10-backoffice-order-pending-desktop.png)
*Picture 8.10: Pending online order ready for Admin confirmation.*

![Picture 8.11: Confirmed order ready for Store Keeper dispatch](assets/screenshots/08-storefront-and-orders/08-11-backoffice-order-confirmed-desktop.png)
*Picture 8.11: Confirmed order ready for Store Keeper dispatch.*

![Picture 8.12: Dispatched order view](assets/screenshots/08-storefront-and-orders/08-12-backoffice-order-dispatched-desktop.png)
*Picture 8.12: Dispatched order view.*

## Common mistakes

- **Staff trying to order on the storefront:** Staff accounts cannot use the customer **Account** pages. Always use a **Customer** account for online orders.
- **Dispatching before verifying Bank Transfer:** Always wait for **Accountant** verification on bank-transfer orders before dispatching.

## Quick summary

- Customers browse `/en/shop`, add items to the **Cart Drawer**, and order at `/en/checkout` (Cash on Delivery or Bank Transfer).
- **Admin** confirms pending orders; **Accountant** verifies bank transfer proofs; **Store Keeper** dispatches (FEFO) and marks delivered.
- Print a **Delivery Note PDF** directly from the order detail page.
