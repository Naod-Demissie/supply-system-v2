import { Role } from "@prisma/client";

export const PERMISSIONS = [
  // Warehouse
  "warehouse:read",
  "warehouse:create",
  "warehouse:update",

  // User
  "user:read",
  "user:create",
  "user:update",
  "user:deactivate",

  // Settings
  "settings:read",
  "settings:update",
  "settings:taxBank",

  // Products & Categories
  "product:read",
  "product:create",
  "product:update",
  "product:price",
  "category:manage",

  // Stock & Inventory
  "stock:read",
  "stock:valuation",
  "stock:receive",
  "stock:adjust",
  "stock:count",
  "stock:writeoff",
  "stock:overrideNearExpiry",

  // Van Stock (Issue / Request / Return / Day Close)
  "issue:read",
  "issue:create",
  "issue:confirmReceipt",
  "issue:resolve",
  "request:create",
  "request:manage",
  "return:create",
  "return:count",
  "return:acknowledge",

  // Supplier & Purchasing
  "supplier:read",
  "supplier:manage",
  "purchase:read",
  "purchase:create",
  "purchase:update",
  "purchase:receive",
  "supplierInvoice:read",
  "supplierInvoice:manage",

  // Online Orders
  "order:read",
  "order:confirm",
  "order:dispatch",
  "order:deliver",
  "order:verifyPayment",

  // Sales
  "sale:create",
  "sale:read",
  "sale:readOwn",
  "sale:void",
  "reconciliation:read",
  "reconciliation:verify",

  // Customers & Collections
  "customer:read",
  "customer:create",
  "customer:update",
  "customer:creditSettings",
  "customer:collect",
  "customer:writeOff",

  // Field & Tracking
  "field:access",
  "tracking:view",

  // Expenses
  "expense:read",
  "expense:create",
  "expenseType:manage",

  // Staff & Payroll
  "employee:read",
  "employee:manage",
  "attendance:read",
  "attendance:mark",
  "leave:read",
  "leave:apply",
  "leave:approve",
  "leave:manageTypes",
  "payroll:read",
  "payroll:manage",

  // Reports
  "report:view",
  "report:export",

  // Dashboard
  "dashboard:view",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ADMIN_PERMISSIONS = PERMISSIONS.filter(
  (p) =>
    p !== "sale:create" &&
    p !== "issue:create" &&
    p !== "return:create" &&
    p !== "return:count" &&
    p !== "reconciliation:verify"
);

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  SYSTEM_ADMIN: ADMIN_PERMISSIONS,

  ADMIN: ADMIN_PERMISSIONS,

  ACCOUNTANT: [
    "warehouse:read",
    "settings:read",
    "settings:taxBank",
    "product:read",
    "stock:read",
    "stock:valuation",
    "issue:read",
    "supplier:read",
    "purchase:read",
    "supplierInvoice:read",
    "supplierInvoice:manage",
    "order:read",
    "order:verifyPayment",
    "sale:read",
    "sale:readOwn",
    "sale:void",
    "reconciliation:read",
    "customer:read",
    "customer:creditSettings",
    "customer:collect",
    "customer:writeOff",
    "expense:read",
    "expense:create",
    "expenseType:manage",
    "employee:read",
    "attendance:read",
    "leave:read",
    "payroll:read",
    "payroll:manage",
    "report:view",
    "report:export",
    "dashboard:view",
  ],

  STORE_KEEPER: [
    "warehouse:read",
    "product:read",
    "stock:read",
    "stock:receive",
    "stock:adjust",
    "stock:count",
    "stock:writeoff",
      "issue:read",
    "issue:create",
    "issue:resolve",
    "request:manage",
    "return:count",
    "reconciliation:read",
    "reconciliation:verify",
    "supplier:read",
    "purchase:read",
    "purchase:receive",
    "order:read",
    "order:confirm",
    "order:dispatch",
    "order:deliver",
    "customer:read",
    "report:view",
    "report:export",
    "dashboard:view",
  ],

  SALES: [
    "product:read",
    "issue:read",
    "issue:confirmReceipt",
    "return:create",
    "return:acknowledge",
    "sale:create",
    "sale:readOwn",
    "reconciliation:read",
    "customer:read",
    "customer:create",
    "customer:collect",
    "field:access",
    "leave:apply",
    "leave:read",
    "payroll:read",
    "report:view",
    "dashboard:view",
  ],

  CUSTOMER: [],
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function canAny(role: Role, permissions: readonly Permission[]): boolean {
  return permissions.some((p) => can(role, p));
}

export function canAll(role: Role, permissions: readonly Permission[]): boolean {
  return permissions.every((p) => can(role, p));
}

export const STAFF_ROLES: readonly Role[] = [
  Role.ADMIN,
  Role.ACCOUNTANT,
  Role.STORE_KEEPER,
  Role.SALES,
];

export function isStaffRole(role: Role): boolean {
  return STAFF_ROLES.includes(role);
}
