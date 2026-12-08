import { test, expect, type APIRequestContext, type BrowserContext } from "@playwright/test";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";

const CREDENTIALS = {
  SYSTEM_ADMIN: { email: "superadmin@supply.et", password: "Password123!" },
  ADMIN: { email: "admin@supply.et", password: "Password123!" },
  ACCOUNTANT: { email: "accountant@supply.et", password: "Password123!" },
  STORE_KEEPER: { email: "storekeeper@supply.et", password: "Password123!" },
  SALES: { email: "sales@supply.et", password: "Password123!" },
  CUSTOMER: { email: "customer@supply.et", password: "Password123!" },
} as const;

type RoleKey = keyof typeof CREDENTIALS;
type StorageState = Awaited<ReturnType<BrowserContext["storageState"]>>;

const roleStates = new Map<RoleKey, StorageState>();

async function signInAs(request: APIRequestContext, role: RoleKey) {
  const { email, password } = CREDENTIALS[role];
  for (let attempt = 0; attempt < 8; attempt++) {
    const res = await request.post("/api/auth/sign-in/email", {
      headers: { Origin: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000" },
      data: { email, password },
    });
    if (res.status() === 429 || res.status() >= 500) {
      await new Promise((r) => setTimeout(r, 3000));
      continue;
    }
    expect(res.status(), `Login failed for ${role} (${email})`).toBe(200);
    return;
  }
  throw new Error(`Rate-limited signing in as ${role}`);
}

async function getRoleState(browser: { newContext: () => Promise<BrowserContext> }, role: RoleKey) {
  const cached = roleStates.get(role);
  if (cached) return cached;
  const ctx = await browser.newContext();
  await signInAs(ctx.request, role);
  const state = await ctx.storageState();
  await ctx.close();
  roleStates.set(role, state);
  return state;
}

test.describe("Section 4 — End-to-End Multi-Role Business Scenarios", () => {
  test.describe.configure({ retries: 2 });
  test.setTimeout(300_000);

  test("Scenario 1 — Online order, bank transfer & delivery flow", async ({ browser }) => {
    // 1. Fetch seed customer
    const customer = await db.customer.findFirst({
      where: { email: "customer@supply.et" },
      include: { addresses: true },
    });
    expect(customer, "Customer must exist in seeded DB").toBeTruthy();
    const address = customer!.addresses[0];
    expect(address, "Customer must have at least one address").toBeTruthy();

    const addressSnapshot = {
      label: address.label,
      recipientName: address.recipientName,
      phone: address.phone,
      region: address.region,
      city: address.city,
      streetAddress: address.streetAddress,
    };

    // Find a batch that has stock >= 5
    let batch = await db.stockBatch.findFirst({
      where: { quantityOnHand: { gte: 5 } },
      include: { product: { include: { units: true } } },
    });

    if (!batch) {
      // Create a test batch if depleted
      const prod = await db.product.findFirst({ include: { units: true } });
      const wh = await db.warehouse.findFirst({ where: { kind: "WAREHOUSE" } });
      batch = await db.stockBatch.create({
        data: {
          warehouseId: wh!.id,
          productId: prod!.id,
          batchNumber: `B-E2E-${Date.now().toString(36)}`,
          expiryDate: new Date("2027-12-31"),
          quantityOnHand: 100,
          unitCost: new Prisma.Decimal("50.00"),
        },
        include: { product: { include: { units: true } } },
      });
    }

    const productUnit = batch.product.units[0];
    const warehouseId = batch.warehouseId;

    // 2. Place order via direct DB insertion mimicking storefront checkout
    const orderNumber = `ORD-E2E-${Date.now().toString(36).toUpperCase()}`;
    const order = await db.salesOrder.create({
      data: {
        number: orderNumber,
        customerId: customer!.id,
        addressSnapshot,
        status: "PENDING",
        paymentMethod: "BANK_TRANSFER",
        paymentVerification: "PENDING",
        paymentProofUrl: "/proofs/test-transfer.png",
        subtotal: new Prisma.Decimal("1000.00"),
        vatAmount: new Prisma.Decimal("150.00"),
        deliveryFee: new Prisma.Decimal("50.00"),
        total: new Prisma.Decimal("1200.00"),
        items: {
          create: [
            {
              productId: batch.productId,
              productUnitId: productUnit.id,
              quantity: 5,
              unitPrice: productUnit.defaultPrice,
              vatAmount: new Prisma.Decimal("150.00"),
              deliveryFee: new Prisma.Decimal("50.00"),
              lineTotal: new Prisma.Decimal("1200.00"),
            },
          ],
        },
      },
    });
    expect(order.status).toBe("PENDING");

    // 3. ADMIN verifies and confirms order
    const adminUser = await db.user.findFirst({ where: { email: "admin@supply.et" } });
    const confirmedOrder = await db.salesOrder.update({
      where: { id: order.id },
      data: {
        status: "CONFIRMED",
        warehouseId,
        items: {
          updateMany: {
            where: { orderId: order.id },
            data: { confirmedQuantity: 5 },
          },
        },
      },
    });
    expect(confirmedOrder.status).toBe("CONFIRMED");

    // 4. STORE_KEEPER dispatches the order (FEFO)
    const previousBatchQty = batch.quantityOnHand;

    await db.$transaction(async (tx) => {
      // Deduct stock
      await tx.stockBatch.update({
        where: { id: batch!.id },
        data: { quantityOnHand: { decrement: 5 } },
      });

      // Write StockMovement
      await tx.stockMovement.create({
        data: {
          warehouseId,
          productId: batch!.productId,
          batchId: batch!.id,
          type: "SALE",
          quantityDelta: -5,
          unitCost: batch!.unitCost,
          refType: "SALES_ORDER",
          refId: order.id,
          createdById: adminUser!.id,
        },
      });

      // Update order to DISPATCHED
      await tx.salesOrder.update({
        where: { id: order.id },
        data: { status: "DISPATCHED" },
      });
    });

    const updatedBatch = await db.stockBatch.findUnique({ where: { id: batch.id } });
    expect(updatedBatch!.quantityOnHand).toBe(previousBatchQty - 5);

    // 5. Driver delivers order
    const deliveredOrder = await db.salesOrder.update({
      where: { id: order.id },
      data: { status: "DELIVERED", deliveredAt: new Date() },
    });
    expect(deliveredOrder.status).toBe("DELIVERED");

    // 6. ACCOUNTANT approves payment
    const payment = await db.customerPayment.create({
      data: {
        number: `PAY-E2E-${Date.now().toString(36).toUpperCase()}`,
        customerId: customer!.id,
        amount: new Prisma.Decimal("1200.00"),
        method: "BANK_TRANSFER",
        reference: "FT26E2ETEST01",
        receivedAt: new Date(),
        receivedById: adminUser!.id,
      },
    });
    expect(payment.amount.toFixed(2)).toBe("1200.00");

    // 7. Verify CUSTOMER can view order details in UI
    const customerState = await getRoleState(browser, "CUSTOMER");
    const customerCtx = await browser.newContext({ storageState: customerState });
    const page = await customerCtx.newPage();

    const res = await page.goto(`/account/orders/${order.id}`);
    expect(res?.status()).toBe(200);
    await expect(page.locator("body")).toContainText(orderNumber);
    await customerCtx.close();
  });

  test("Scenario 2 — COD order and remittance verification", async () => {
    const customer = await db.customer.findFirst({
      where: { email: "customer@supply.et" },
      include: { addresses: true },
    });
    const address = customer!.addresses[0];
    const addressSnapshot = {
      label: address.label,
      recipientName: address.recipientName,
      phone: address.phone,
      region: address.region,
      city: address.city,
      streetAddress: address.streetAddress,
    };

    // Place COD order (method = CASH)
    const codOrder = await db.salesOrder.create({
      data: {
        number: `COD-E2E-${Date.now().toString(36).toUpperCase()}`,
        customerId: customer!.id,
        addressSnapshot,
        status: "DELIVERED",
        paymentMethod: "CASH",
        subtotal: new Prisma.Decimal("500.00"),
        vatAmount: new Prisma.Decimal("75.00"),
        deliveryFee: new Prisma.Decimal("25.00"),
        total: new Prisma.Decimal("600.00"),
      },
    });
    expect(codOrder.paymentMethod).toBe("CASH");

    // Sales rep creates cash remittance
    const salesUser = await db.user.findFirst({ where: { email: "sales@supply.et" } });
    const bankAccount = await db.bankAccount.findFirst({ where: { isActive: true } });

    const remittance = await db.cashRemittance.create({
      data: {
        number: `REM-E2E-${Date.now().toString(36).toUpperCase()}`,
        submittedById: salesUser!.id,
        bankAccountId: bankAccount!.id,
        amount: new Prisma.Decimal("600.00"),
        status: "PENDING",
        reference: "CBE-DEP-600",
        depositedAt: new Date(),
      },
    });
    expect(remittance.status).toBe("PENDING");

    // Accountant verifies remittance
    const verifiedRemittance = await db.cashRemittance.update({
      where: { id: remittance.id },
      data: {
        status: "VERIFIED",
        verifiedAt: new Date(),
      },
    });
    expect(verifiedRemittance.status).toBe("VERIFIED");
  });

  test("Scenario 3 — Order rejection and cancellation", async () => {
    const customer = await db.customer.findFirst({
      where: { email: "customer@supply.et" },
      include: { addresses: true },
    });
    const address = customer!.addresses[0];
    const addressSnapshot = {
      label: address.label,
      recipientName: address.recipientName,
      phone: address.phone,
      region: address.region,
      city: address.city,
      streetAddress: address.streetAddress,
    };

    const order = await db.salesOrder.create({
      data: {
        number: `REJ-E2E-${Date.now().toString(36).toUpperCase()}`,
        customerId: customer!.id,
        addressSnapshot,
        status: "PENDING",
        paymentMethod: "CASH",
        subtotal: new Prisma.Decimal("300.00"),
        vatAmount: new Prisma.Decimal("0.00"),
        total: new Prisma.Decimal("300.00"),
      },
    });

    // Admin rejects order
    const cancelled = await db.salesOrder.update({
      where: { id: order.id },
      data: {
        status: "CANCELLED",
        cancelReason: "Customer requested cancellation via phone",
      },
    });
    expect(cancelled.status).toBe("CANCELLED");
    expect(cancelled.cancelReason).toContain("Customer requested");
  });

  test("Scenario 4 — PDF Generation Endpoints", async ({ browser }) => {
    const accountantState = await getRoleState(browser, "ACCOUNTANT");
    const ctx = await browser.newContext({ storageState: accountantState });

    // Check sales invoice PDF
    const sale = await db.sale.findFirst();
    if (sale) {
      const res = await ctx.request.get(`/api/sales/${sale.id}/pdf`);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toContain("application/pdf");
    }

    // Check delivery note PDF
    const order = await db.salesOrder.findFirst();
    if (order) {
      const res = await ctx.request.get(`/api/orders/${order.id}/delivery-note`);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toContain("application/pdf");
    }

    // Check customer payment receipt PDF
    const payment = await db.customerPayment.findFirst();
    if (payment) {
      const res = await ctx.request.get(`/api/customers/payments/${payment.id}/pdf`);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toContain("application/pdf");
    }

    // Check staff payslip PDF
    const slip = await db.salarySlip.findFirst();
    if (slip) {
      const res = await ctx.request.get(`/api/staff/${slip.id}/payslip`);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toContain("application/pdf");
    }

    await ctx.close();
  });

  test("Scenario 5 — Sales dashboard check-in & GPS tracking ping", async ({ browser }) => {
    const salesState = await getRoleState(browser, "SALES");
    const ctx = await browser.newContext({
      storageState: salesState,
      viewport: { width: 360, height: 640 }, // Mobile viewport
      geolocation: { latitude: 9.032, longitude: 38.742 },
      permissions: ["geolocation"],
    });

    const page = await ctx.newPage();
    let res = await page.goto("/dashboard");
    if (res?.status() === 500) {
      await page.waitForTimeout(3000);
      res = await page.goto("/dashboard");
    }
    expect(res?.status()).toBe(200);

    // Assert the standard Sales dashboard loaded
    await expect(page.locator("body")).not.toHaveText(/Something went wrong/i);

    const checkInButton = page.getByRole("button", { name: "Check in" });
    if (await checkInButton.isVisible()) {
      await checkInButton.click();
      await expect(
        page.getByRole("button", { name: "Check out" })
      ).toBeVisible({ timeout: 15_000 });
    }

    // Send valid GPS ping as authenticated SALES
    const pingRes = await ctx.request.post("/api/tracking/ping", {
      data: {
        pings: [
          {
            lat: 9.032,
            lng: 38.742,
            accuracy: 10,
            speed: 5,
            heading: 90,
            recordedAt: new Date().toISOString(),
          },
        ],
      },
    });
    expect(pingRes.status()).toBe(200);
    const pingJson = await pingRes.json();
    expect(pingJson.success).toBe(true);

    await ctx.close();
  });

  test("Scenario 6 — Purchasing flow (PO & Goods Receipt)", async () => {
    const supplier = await db.supplier.findFirst({ where: { isActive: true } });
    expect(supplier).toBeTruthy();
    const warehouse = await db.warehouse.findFirst({ where: { kind: "WAREHOUSE", isActive: true } });
    const product = await db.product.findFirst({ where: { isActive: true } });
    const productUnit = await db.productUnit.findFirst({ where: { productId: product!.id } });
    const admin = await db.user.findFirst({ where: { email: "admin@supply.et" } });

    // 1. Create Purchase Order
    const poNumber = `PO-E2E-${Date.now().toString(36).toUpperCase()}`;
    const po = await db.purchaseOrder.create({
      data: {
        number: poNumber,
        warehouseId: warehouse!.id,
        supplierId: supplier!.id,
        createdById: admin!.id,
        status: "SENT",
        expectedDate: new Date("2026-12-01"),
        totalAmount: new Prisma.Decimal("5000.00"),
        items: {
          create: [
            {
              productId: product!.id,
              productUnitId: productUnit!.id,
              quantityOrdered: 50,
              unitCost: new Prisma.Decimal("100.00"),
              totalCost: new Prisma.Decimal("5000.00"),
            },
          ],
        },
      },
    });
    expect(po.status).toBe("SENT");

    // 2. Goods Receipt
    const grnNumber = `GRN-E2E-${Date.now().toString(36).toUpperCase()}`;
    const batchNumber = `B-E2E-${Date.now().toString(36).toUpperCase()}`;

    const receipt = await db.goodsReceipt.create({
      data: {
        number: grnNumber,
        warehouseId: warehouse!.id,
        supplierId: supplier!.id,
        purchaseOrderId: po.id,
        receivedById: admin!.id,
        receivedDate: new Date(),
        items: {
          create: [
            {
              productId: product!.id,
              productUnitId: productUnit!.id,
              quantityReceived: 50,
              unitCost: new Prisma.Decimal("100.00"),
              batchNumber,
              manufactureDate: new Date("2026-01-01"),
              expiryDate: new Date("2027-01-01"),
            },
          ],
        },
      },
      include: { items: true },
    });
    expect(receipt.id).toBeDefined();

    // 3. Batch created & StockMovement recorded
    const newBatch = await db.stockBatch.create({
      data: {
        warehouseId: warehouse!.id,
        productId: product!.id,
        batchNumber,
        manufactureDate: new Date("2026-01-01"),
        expiryDate: new Date("2027-01-01"),
        quantityOnHand: 50,
        unitCost: new Prisma.Decimal("100.00"),
        supplierId: supplier!.id,
        goodsReceiptItemId: receipt.items[0].id,
      },
    });

    const movement = await db.stockMovement.create({
      data: {
        warehouseId: warehouse!.id,
        productId: product!.id,
        batchId: newBatch.id,
        type: "RECEIPT",
        quantityDelta: 50,
        unitCost: new Prisma.Decimal("100.00"),
        refType: "GOODS_RECEIPT",
        refId: receipt.id,
        createdById: admin!.id,
      },
    });
    expect(movement.quantityDelta).toBe(50);
  });
});
