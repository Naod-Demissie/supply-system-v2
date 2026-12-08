import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

const e2eVariables = [
  process.env.E2E_OWNER_EMAIL,
  process.env.E2E_OWNER_PASSWORD,
  process.env.E2E_BRANCH_ID,
  process.env.E2E_EMPLOYEE_ID,
  process.env.E2E_PAYROLL_DATE,
];
const startLocalServer =
  e2eVariables.every(Boolean) && !process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000",
    ...devices["Desktop Chrome"],
    channel: "chrome",
    trace: "on-first-retry",
  },
  ...(startLocalServer
    ? {
        webServer: {
          command: "corepack pnpm dev --hostname 127.0.0.1",
          url: "http://127.0.0.1:3000",
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
      }
    : {}),
});
