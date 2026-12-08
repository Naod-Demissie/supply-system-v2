import { expect, test } from "@playwright/test";

function readE2EConfig() {
  const ownerEmail = process.env.E2E_OWNER_EMAIL;
  const ownerPassword = process.env.E2E_OWNER_PASSWORD;
  const warehouseId = process.env.E2E_BRANCH_ID;
  const employeeId = process.env.E2E_EMPLOYEE_ID;
  const payrollDate = process.env.E2E_PAYROLL_DATE;
  if (!ownerEmail || !ownerPassword || !warehouseId || !employeeId || !payrollDate) {
    return null;
  }
  return { ownerEmail, ownerPassword, warehouseId, employeeId, payrollDate };
}

const config = readE2EConfig();
test.skip(
  !config,
  "Set E2E_OWNER_EMAIL, E2E_OWNER_PASSWORD, E2E_BRANCH_ID, E2E_EMPLOYEE_ID, and E2E_PAYROLL_DATE for an isolated test database."
);

test("leave, attendance, payroll, heatmap, and salary history workflow", async ({
  page,
}) => {
  if (!config) return;
  const { ownerEmail, ownerPassword, warehouseId, employeeId, payrollDate } = config;
  const date = payrollDate;
  expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(ownerEmail);
  await page.getByLabel("Password").fill(ownerPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/dashboard/);

  const typeName = `E2E Unpaid ${Date.now()}`;
  const shortCode = Math.random().toString(36).slice(2, 5).toUpperCase();
  await page.goto(`/staff/leave?warehouseId=${warehouseId}`);
  await page.getByRole("tab", { name: "Leave Types" }).click();
  const typeForm = page.locator("form").last();
  await typeForm.locator('input[type="text"]').nth(0).fill(typeName);
  await typeForm.locator('input[type="text"]').nth(1).fill(shortCode);
  await typeForm.getByRole("switch").nth(0).click();
  await typeForm.getByRole("button", { name: "Save leave type" }).click();
  await expect(page.getByRole("option", { name: typeName })).toBeVisible();

  const leaveForm = page.locator("form").first();
  const employeeSelect = leaveForm.locator("select").nth(0);
  expect(await employeeSelect.locator("option").count()).toBeGreaterThan(1);
  await employeeSelect.selectOption(employeeId);
  const employeeName =
    (await employeeSelect.locator("option:checked").textContent())
      ?.split(" · ")[0]
      .trim() ?? "";
  expect(employeeName).not.toBe("");
  await leaveForm.locator("select").nth(1).selectOption({ label: typeName });
  await leaveForm.locator('input[type="date"]').nth(0).fill(date);
  await leaveForm.locator('input[type="date"]').nth(1).fill(date);
  await leaveForm.getByRole("button", { name: "Apply", exact: true }).click();

  const leaveRequest = page.locator("article").filter({ hasText: typeName });
  await expect(leaveRequest).toContainText("Pending");
  await leaveRequest.getByRole("button", { name: "Approve" }).click();
  await expect(
    page.locator("article").filter({ hasText: typeName })
  ).toContainText("Approved");

  await page.goto(
    `/staff/attendance?warehouseId=${warehouseId}&date=${date}`
  );
  await expect(page.getByText(typeName, { exact: false }).first()).toBeVisible();
  await page.getByRole("button", { name: "Mark all present" }).click();
  await expect(page.getByText("Present", { exact: true }).first()).toBeVisible();

  await page.goto("/staff/payroll");
  await page.getByLabel("Period start").fill(date);
  await page.getByLabel("Period end").fill(date);
  await page.getByRole("button", { name: "Generate payroll" }).click();

  const salarySlip = page.locator("article").filter({ hasText: employeeName });
  await expect(salarySlip).toContainText("1.0 days");
  const deductionText = await salarySlip
    .getByText(/Unpaid-day deduction/)
    .textContent();
  const deduction = Number(deductionText?.match(/ETB\s+([\d.]+)/)?.[1]);
  expect(deduction).toBeGreaterThan(0);

  await page.goto(`/staff/${employeeId}`);
  const salaryText = await page
    .getByText("Basic salary", { exact: true })
    .locator("..")
    .textContent();
  const basicSalary = Number(salaryText?.match(/ETB\s+([\d.]+)/)?.[1]);
  expect(basicSalary).toBeGreaterThan(0);
  expect(deduction).toBeCloseTo(basicSalary, 2);
  await page.getByRole("tab", { name: "Attendance" }).click();
  await expect(page.getByLabel(/On leave/).first()).toBeVisible();
  await page.getByRole("tab", { name: /Salary history/ }).click();
  await expect(page.getByText("Salary change history")).toBeVisible();
});
