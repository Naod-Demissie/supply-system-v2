import { test, expect, type APIRequestContext, type BrowserContext } from "@playwright/test";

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

test.describe("RBAC & Authorization Walls", () => {
  test.setTimeout(300_000);

  test("Unauthenticated API calls return 401 and cron endpoints reject missing CRON_SECRET", async ({
    request,
  }) => {
    const protectedApis = [
      "/api/tracking/live",
      "/api/tracking/route?userId=test",
      "/api/export/sales?format=pdf",
    ];
    for (const url of protectedApis) {
      const res = await request.get(url);
      expect(res.status(), `${url} should require auth`).toBe(401);
    }

    const pingRes = await request.post("/api/tracking/ping", {
      data: { pings: [{ lat: 9.0, lng: 38.7 }] },
    });
    expect(pingRes.status()).toBe(401);

    const crons = [
      "/api/cron/expiry-alerts",
      "/api/cron/low-stock",
      "/api/cron/daily-summary",
      "/api/cron/overdue-receivables",
      "/api/cron/tracking-cleanup",
    ];
    for (const cron of crons) {
      const res = await request.get(cron);
      expect(res.status(), `${cron} should reject unauthenticated`).toBe(401);
      const badRes = await request.get(cron, {
        headers: { Authorization: "Bearer invalid-secret" },
      });
      expect(badRes.status(), `${cron} should reject wrong secret`).toBe(401);
    }
  });

  test("CUSTOMER cannot access staff app routes, tracking, or staff APIs; can access /account and /checkout", async ({
    browser,
  }) => {
    const storageState = await getRoleState(browser, "CUSTOMER");
    const context = await browser.newContext({ storageState });
    const page = await context.newPage();

    for (const allowed of ["/account", "/account/orders", "/account/addresses", "/checkout"]) {
      await page.goto(allowed, { waitUntil: "domcontentloaded" });
      expect(page.url()).toContain(allowed.replace("/en", ""));
    }

    const blockedRoutes = [
      "/dashboard",
      "/products",
      "/inventory",
      "/orders",
      "/customers",
      "/accounting",
      "/staff",
      "/settings",
      "/tracking",
    ];
    for (const blocked of blockedRoutes) {
      await page.goto(blocked, { waitUntil: "networkidle" });
      await page.waitForURL(/\/account/, { timeout: 15_000 });
      expect(page.url(), `CUSTOMER should be redirected away from ${blocked}`).toContain("/account");
    }

    const liveRes = await context.request.get("/api/tracking/live");
    expect(liveRes.status()).toBe(403);

    const exportRes = await context.request.get("/api/export/sales?format=pdf");
    expect(exportRes.status()).toBe(403);

    const uploadRes = await context.request.post("/api/upload", {
      multipart: {
        folder: "products",
        file: { name: "test.png", mimeType: "image/png", buffer: Buffer.from("89504e47", "hex") },
      },
    });
    expect(uploadRes.status()).toBe(403);

    await context.close();
  });

  test("Staff roles cannot access /account or /checkout", async ({ browser }) => {
    for (const role of ["SYSTEM_ADMIN", "ADMIN", "ACCOUNTANT", "STORE_KEEPER", "SALES"] as RoleKey[]) {
      const storageState = await getRoleState(browser, role);
      const context = await browser.newContext({ storageState });
      const page = await context.newPage();

      await page.goto("/account", { waitUntil: "load" });
      await page.waitForURL(/\/dashboard/, { timeout: 15_000 });
      expect(page.url(), `${role} must not stay on /account`).not.toContain("/account");

      await page.goto("/checkout", { waitUntil: "load" });
      await page.waitForURL(/\/dashboard/, { timeout: 15_000 });
      expect(page.url(), `${role} must not stay on /checkout`).not.toContain("/checkout");

      await context.close();
    }
  });

  test("SALES role can access standard Sales workflows; blocked from admin/accounting/tracking", async ({
    browser,
  }) => {
    const storageState = await getRoleState(browser, "SALES");
    const context = await browser.newContext({ storageState });
    const page = await context.newPage();

    for (const allowed of [
      "/dashboard",
      "/sales",
      "/inventory/van-stock",
      "/inventory/issues?tab=returns",
      "/sales/inventory",
      "/sales/van-stock",
      "/sales/van-sale",
      "/sales/customers",
      "/sales/collections/new",
      "/sales/remittances/submit",
      "/sales/day-close",
      "/sales/requests/new",
      "/sales/returns/new",
      "/sales/visits/missing",
      "/sales/leave",
      "/sales/profile",
    ]) {
      const res = await page.goto(allowed, { waitUntil: "domcontentloaded" });
      if (allowed.endsWith("/missing")) {
        expect(res?.status(), `SALES should not expose unknown visit ${allowed}`).toBe(404);
      } else {
        expect(res?.status(), `SALES should load ${allowed}`).toBeLessThan(400);
      }
    }

    const newSaleResponse = await page.goto("/sales/new", {
      waitUntil: "domcontentloaded",
    });
    expect(newSaleResponse?.status()).toBeLessThan(400);
    await expect(page).toHaveURL(/\/en\/sales\/van-sale$/);
    await page.goto("/sales", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("link", { name: /new sale/i }).first()
    ).toHaveAttribute("href", "/sales/van-sale");

    await page.goto("/inventory/van-stock", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("tab")).toHaveCount(0);

    await page.goto("/inventory/issues?tab=returns", {
      waitUntil: "domcontentloaded",
    });
    await expect(page.getByRole("tab", { name: /returns/i })).toHaveAttribute(
      "aria-selected",
      "true"
    );

    for (const blocked of ["/accounting", "/settings", "/purchasing", "/tracking"]) {
      await page.goto(blocked, { waitUntil: "networkidle" });
      const bodyText = await page.locator("body").innerText();
      const redirectedOrDenied =
        !page.url().includes(blocked.replace("/en", "")) ||
        /access restricted|forbidden|access denied|something went wrong|unauthorized|not authorized|not permitted/i.test(bodyText);
      expect(redirectedOrDenied, `SALES should not access ${blocked}`).toBe(true);
    }

    const liveRes = await context.request.get("/api/tracking/live");
    expect(liveRes.status()).toBe(403);

    await context.close();
  });

  test("STORE_KEEPER role can access inventory/orders/receiving; blocked from accounting/payroll/settings/tracking/Sales van", async ({
    browser,
  }) => {
    const storageState = await getRoleState(browser, "STORE_KEEPER");
    const context = await browser.newContext({ storageState });
    const page = await context.newPage();

    for (const allowed of ["/dashboard", "/inventory", "/orders", "/purchasing/receipts"]) {
      const res = await page.goto(allowed, { waitUntil: "domcontentloaded" });
      expect(res?.status(), `STORE_KEEPER should load ${allowed}`).toBeLessThan(400);
    }

    for (const blocked of ["/accounting", "/staff/payroll", "/settings", "/tracking", "/sales/inventory"]) {
      await page.goto(blocked, { waitUntil: "domcontentloaded" });
      await expect(async () => {
        const bodyText = await page.locator("body").innerText();
        const redirectedOrDenied =
          !page.url().includes(blocked.replace("/en", "")) ||
          /access restricted|forbidden|access denied|something went wrong|unauthorized|not authorized|not permitted/i.test(bodyText);
        expect(redirectedOrDenied, `STORE_KEEPER should not access ${blocked}`).toBe(true);
      }).toPass({ timeout: 15_000 });
    }

    await context.close();
  });

  test("ACCOUNTANT role can access accounting/payroll/remittances/settings; blocked from tracking/Sales van", async ({
    browser,
  }) => {
    const storageState = await getRoleState(browser, "ACCOUNTANT");
    const context = await browser.newContext({ storageState });
    const page = await context.newPage();

    for (const allowed of ["/dashboard", "/accounting", "/staff/payroll", "/sales/remittances"]) {
      const res = await page.goto(allowed, { waitUntil: "domcontentloaded" });
      expect(res?.status(), `ACCOUNTANT should load ${allowed}`).toBeLessThan(400);
    }

    for (const blocked of ["/tracking", "/sales/inventory"]) {
      await page.goto(blocked, { waitUntil: "networkidle" });
      const bodyText = await page.locator("body").innerText();
      const redirectedOrDenied =
        !page.url().includes(blocked.replace("/en", "")) ||
        /access restricted|forbidden|access denied|something went wrong|unauthorized|not authorized|not permitted/i.test(bodyText);
      expect(redirectedOrDenied, `ACCOUNTANT should not access ${blocked}`).toBe(true);
    }

    await context.close();
  });

  test("SYSTEM_ADMIN can access all main (app) routes including settings, accounting, payroll, and tracking", async ({
    browser,
  }) => {
    const storageState = await getRoleState(browser, "SYSTEM_ADMIN");
    const context = await browser.newContext({ storageState });
    const page = await context.newPage();

    for (const route of [
      "/dashboard",
      "/orders",
      "/customers",
      "/products",
      "/inventory",
      "/purchasing/orders",
      "/sales",
      "/accounting",
      "/expenses",
      "/staff",
      "/staff/payroll",
      "/tracking",
      "/reports/sales",
      "/settings",
    ]) {
      const res = await page.goto(route, { waitUntil: "domcontentloaded" });
      if (res) {
        expect(res.status(), `SYSTEM_ADMIN should load ${route}`).toBeLessThan(400);
      }
      const mainText = await page.locator("main").innerText().catch(() => "");
      expect(mainText, `${route} should not render error boundary`).not.toMatch(
        /something went wrong|access restricted/i
      );
    }

    const liveRes = await context.request.get("/api/tracking/live");
    expect(liveRes.status()).toBe(200);

    await context.close();
  });

  test("ADMIN has full app access without seeing System Admin in the staff table", async ({
    browser,
  }) => {
    const storageState = await getRoleState(browser, "ADMIN");
    const context = await browser.newContext({ storageState });
    const page = await context.newPage();

    for (const route of [
      "/dashboard",
      "/orders",
      "/customers",
      "/products",
      "/inventory",
      "/purchasing/orders",
      "/sales",
      "/accounting",
      "/expenses",
      "/staff",
      "/staff/leave",
      "/staff/payroll",
      "/tracking",
      "/reports/sales",
      "/settings",
    ]) {
      const res = await page.goto(route, { waitUntil: "domcontentloaded" });
      if (res) {
        expect(res.status(), `ADMIN should load ${route}`).toBeLessThan(400);
      }
      const mainText = await page.locator("main").innerText().catch(() => "");
      expect(mainText, `${route} should not render an access/error boundary`).not.toMatch(
        /something went wrong|access restricted/i
      );
    }

    await page.goto("/staff", { waitUntil: "domcontentloaded" });
    await expect(page.locator("main")).not.toContainText("superadmin@supply.et");

    await context.close();
  });
});
