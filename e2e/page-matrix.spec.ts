import { test, expect, type APIRequestContext, type BrowserContext } from "@playwright/test";
import fs from "fs";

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

const LEFTOVER_RE = /\b(pharmacy|pharmacist|medicine|medication|prescription|dosage|efda|telebirr|cashier|patient|cold chain)\b/i;

async function getRoleState(browser: { newContext: () => Promise<BrowserContext> }, role: RoleKey) {
  const cached = roleStates.get(role);
  if (cached) return cached;
  const ctx = await browser.newContext();
  const { email, password } = CREDENTIALS[role];
  for (let i = 0; i < 8; i++) {
    const res = await ctx.request.post("/api/auth/sign-in/email", {
      headers: { Origin: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000" },
      data: { email, password },
    });
    if (res.status() === 429 || res.status() >= 500) {
      await new Promise((r) => setTimeout(r, 2500));
      continue;
    }
    expect(res.status(), `Sign-in failed for ${role}`).toBe(200);
    break;
  }
  const state = await ctx.storageState();
  await ctx.close();
  roleStates.set(role, state);
  return state;
}

const ROUTES_BY_ROLE: Array<{ role: RoleKey | "PUBLIC"; routes: string[] }> = [
  {
    role: "PUBLIC",
    routes: [
      "/en",
      "/am",
      "/shop",
            "/login",
      "/register",
      "/forgot-password",
      "/sign-in",
    ],
  },
  {
    role: "CUSTOMER",
    routes: [
      "/account",
      "/account/orders",
      "/account/addresses",
      "/account/profile",
      "/checkout",
    ],
  },
  {
    role: "SYSTEM_ADMIN",
    routes: [
      "/dashboard",
      "/am/dashboard",
      "/orders",
      "/customers",
      "/products",
      "/products/new",
      "/products/categories",
      "/products/labels",
      "/inventory",
      "/inventory/opening-stock",
      "/inventory/receive",
      "/inventory/adjustments/new",
      "/inventory/write-offs/new",
      "/inventory/low-stock",
      "/inventory/expiry",
      "/inventory/counts",
      "/inventory/van-stock",
      "/inventory/issues",
      "/inventory/issues/new",
      "/inventory/requests",
      "/inventory/returns",
      "/purchasing/suppliers",
      "/purchasing/suppliers/new",
      "/purchasing/orders",
      "/purchasing/orders/new",
      "/purchasing/receipts",
      "/purchasing/receipts/new",
      "/purchasing/invoices",
      "/purchasing/payables",
      "/sales",
      "/sales/new",
      "/sales/collections",
      "/sales/remittances",
      "/sales/day-closes",
      "/accounting",
      "/accounting/banking",
      "/accounting/aging",
      "/accounting/tax",
      "/accounting/ledger",
      "/accounting/statements",
      "/accounting/periods",
      "/expenses",
      "/staff",
      "/staff/new",
      "/staff/attendance",
      "/staff/leave",
      "/staff/payroll",
      "/tracking",
      "/reports/sales",
      "/reports/profit",
      "/reports/valuation",
      "/reports/expiry",
      "/reports/low-stock",
      "/reports/stock-movement",
      "/reports/van-stock",
      "/reports/issue-return",
      "/reports/receivables",
      "/reports/payables",
      "/reports/collections",
      "/reports/cash-custody",
      "/reports/vat",
      "/reports/withholding",
      "/reports/pnl",
      "/reports/cashbook",
      "/reports/bank-book",
      "/reports/expenses",
      "/reports/orders",
      "/reports/rep-performance",
      "/reports/payroll",
      "/reports/attendance",
      "/reports/leave",
      "/settings",
      "/settings?tab=bankAccounts",
      "/settings?tab=tax",
      "/settings?tab=inventory",
      "/settings?tab=sales",
      "/settings?tab=notifications",
      "/settings?tab=receipts",
      "/settings?tab=localization",
      "/settings?tab=payroll",
      "/settings?tab=fiscal",
      "/settings?tab=tracking",
      "/settings?tab=warehouses",
      "/settings?tab=routes",
      "/profile",
    ],
  },
  {
    role: "SALES",
    routes: [
      "/dashboard",
      "/am/dashboard",
      "/sales",
      "/sales/inventory",
      "/sales/requests/new",
      "/sales/returns/new",
      "/sales/van-sale",
      "/sales/customers",
      "/sales/collections/new",
      "/sales/remittances/submit",
      "/sales/day-close",
      "/sales/leave",
      "/sales/profile",
    ],
  },
];

test.describe("Page Matrix Audit", () => {
  test.setTimeout(600_000);

  test("Crawl all routes across viewports and record results", async ({ browser }) => {
    const rows: string[] = [];
    const findings: string[] = [];

    for (const group of ROUTES_BY_ROLE) {
      const storageState =
        group.role === "PUBLIC" ? undefined : await getRoleState(browser, group.role);
      const context = await browser.newContext({
        ...(storageState ? { storageState } : {}),
        viewport: { width: 1280, height: 800 },
      });
      const page = await context.newPage();

      const consoleErrors: string[] = [];
      const failedRequests: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => {
        consoleErrors.push(err.message);
      });
      page.on("response", (res) => {
        if (res.status() >= 400 && !res.url().includes("favicon.ico")) {
          failedRequests.push(`${res.status()} ${res.url()}`);
        }
      });

      for (const route of group.routes) {
        consoleErrors.length = 0;
        failedRequests.length = 0;

        await page.setViewportSize({ width: 1280, height: 800 });
        const res = await page.goto(route, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(400);

        const status = res?.status() ?? 200;
        const bodyText = await page.locator("body").innerText().catch(() => "");
        const hasErrorBoundary = /something went wrong|application error|missing_message/i.test(
          bodyText
        );
        const leftoverMatch = bodyText.match(LEFTOVER_RE);

        // Mobile 360x640 overflow check
        await page.setViewportSize({ width: 360, height: 640 });
        await page.waitForTimeout(150);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 2
        );

        const cleanConsole = consoleErrors.length === 0 && failedRequests.length === 0;
        const ok = status < 400 && !hasErrorBoundary && cleanConsole && !leftoverMatch && !overflow;

        if (!ok) {
          findings.push(
            `${group.role} | ${route} | status=${status} | errBoundary=${hasErrorBoundary} | console=${consoleErrors.length} | net=${failedRequests.length} (${failedRequests.slice(0, 2).join("; ")}) | leftover=${leftoverMatch?.[0] ?? "none"} | overflow360=${overflow}`
          );
        }

        rows.push(
          `| ${route} | ${group.role} | 360, 1280 | ${cleanConsole ? "Yes" : `No (${consoleErrors.length + failedRequests.length})`} | ${leftoverMatch ? leftoverMatch[0] : "None"} | - | - | ${status < 400 && !hasErrorBoundary ? "Yes" : "No"} | - | - | - | - | - | ${hasErrorBoundary ? "Error" : "OK"} | ${route.startsWith("/am") ? "am" : "en"} | - | - | ${overflow ? "Overflow" : "OK"} | ${ok ? "OK" : "Issue"} | - |`
        );
      }

      await context.close();
    }

    const header =
      "# Page, Tab & Form Inspection Matrix\n\n" +
      "| Route | Roles | Viewports checked | Loads w/o console errors | Pharmacy leftovers | Forms tested | Create | Read | Update | Delete/Deactivate | Validation | Empty state | Loading | Error | i18n en/am | Dual calendar | Print/PDF | Responsive | Status | Defect ids |\n" +
      "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n";
    fs.writeFileSync("audit/PAGE_MATRIX.md", header + rows.join("\n") + "\n");
    fs.writeFileSync("audit/page_findings.txt", findings.join("\n") + "\n");
    console.log(`Crawled ${rows.length} routes. Findings: ${findings.length}`);
    if (findings.length > 0) {
      console.log(findings.join("\n"));
    }
  });
});
