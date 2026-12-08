import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { assertWarehouseAccess, requirePermission } from "@/lib/rbac/guards";
import {
  PurchaseOrderStatus,
  SupplierInvoiceStatus,
  Prisma,
} from "@prisma/client";
import { parseSortDirection, parseSortField } from "@/lib/table-sorting";

// ==========================================
// Suppliers Queries
// ==========================================

function buildSupplierWhere(params?: {
  search?: string;
  isActive?: boolean;
}): Prisma.SupplierWhereInput {
  const where: Prisma.SupplierWhereInput = {};

  if (params?.isActive !== undefined) {
    where.isActive = params.isActive;
  }

  if (params?.search) {
    const term = params.search.trim();
    where.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { contactPerson: { contains: term, mode: "insensitive" } },
      { phone: { contains: term } },
      { tin: { contains: term } },
    ];
  }

  return where;
}

export async function getSuppliers(params?: {
  search?: string;
  isActive?: boolean;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "supplier:read");

  return db.supplier.findMany({
    where: buildSupplierWhere(params),
    orderBy: { name: "asc" },
  });
}

export async function getSuppliersPage(params: {
  search?: string;
  isActive?: boolean;
  take: number;
  skip: number;
  sortBy?: string;
  sortDirection?: string;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "supplier:read");

  const where = buildSupplierWhere(params);
  const sortBy = parseSortField(
    params.sortBy,
    ["name", "contactPerson", "phone", "paymentTerms", "status"] as const,
    "name"
  );
  const direction = parseSortDirection(params.sortDirection, "asc");
  const orderBy: Prisma.SupplierOrderByWithRelationInput =
    sortBy === "contactPerson"
      ? { contactPerson: direction }
      : sortBy === "phone"
        ? { phone: direction }
        : sortBy === "paymentTerms"
          ? { paymentTermsDays: direction }
          : sortBy === "status"
            ? { isActive: direction }
            : { name: direction };
  const [suppliers, total] = await Promise.all([
    db.supplier.findMany({
      where,
      orderBy,
      take: params.take,
      skip: params.skip,
    }),
    db.supplier.count({ where }),
  ]);

  return { suppliers, total };
}

export async function getSupplierById(id: string) {
  const user = await requireActiveUser();
  requirePermission(user, "supplier:read");

  return db.supplier.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          purchaseOrders: true,
          goodsReceipts: true,
          invoices: true,
        },
      },
    },
  });
}

export async function getSupplierDetailById(id: string) {
  const user = await requireActiveUser();
  requirePermission(user, "supplier:read");

  const supplier = await db.supplier.findUnique({
    where: { id },
    include: {
      purchaseOrders: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          number: true,
          status: true,
          orderDate: true,
          totalAmount: true,
          warehouse: { select: { id: true, name: true, code: true } },
          _count: { select: { items: true } },
        },
      },
      goodsReceipts: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          number: true,
          receivedDate: true,
          supplierInvoiceNo: true,
          warehouse: { select: { id: true, name: true, code: true } },
          _count: { select: { items: true } },
        },
      },
      invoices: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          invoiceNo: true,
          status: true,
          invoiceDate: true,
          dueDate: true,
          amount: true,
          paidAmount: true,
          warehouse: { select: { id: true, name: true, code: true } },
        },
      },
      _count: {
        select: {
          purchaseOrders: true,
          goodsReceipts: true,
          invoices: true,
        },
      },
    },
  });

  if (!supplier) return null;

  return {
    ...supplier,
    purchaseOrders: supplier.purchaseOrders.map((po) => ({
      ...po,
      totalAmount: po.totalAmount.toNumber(),
    })),
    invoices: supplier.invoices.map((inv) => ({
      ...inv,
      amount: inv.amount.toNumber(),
      paidAmount: inv.paidAmount.toNumber(),
    })),
  };
}

// ==========================================
// Purchase Orders Queries
// ==========================================

export async function getPurchaseOrders(
  warehouseId: string,
  params?: {
    status?: PurchaseOrderStatus;
    supplierId?: string;
    search?: string;
    sortBy?: string;
    sortDirection?: string;
    take?: number;
    skip?: number;
  }
) {
  const user = await requireActiveUser();
  requirePermission(user, "purchase:read");
  assertWarehouseAccess(user, warehouseId);

  const where: Prisma.PurchaseOrderWhereInput = {
    warehouseId,
  };

  if (params?.status) {
    where.status = params.status;
  }

  if (params?.supplierId) {
    where.supplierId = params.supplierId;
  }

  if (params?.search) {
    const term = params.search.trim();
    where.OR = [
      { number: { contains: term, mode: "insensitive" } },
      { supplier: { name: { contains: term, mode: "insensitive" } } },
    ];
  }

  const sortBy = parseSortField(
    params?.sortBy,
    ["number", "supplier", "orderDate", "status", "totalAmount"] as const,
    "orderDate"
  );
  const direction = parseSortDirection(params?.sortDirection);
  const orderBy: Prisma.PurchaseOrderOrderByWithRelationInput =
    sortBy === "supplier"
      ? { supplier: { name: direction } }
      : sortBy === "status"
        ? { status: direction }
        : sortBy === "totalAmount"
          ? { totalAmount: direction }
          : sortBy === "number"
            ? { number: direction }
            : { orderDate: direction };

  const [orders, total] = await Promise.all([
    db.purchaseOrder.findMany({
      where,
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            phone: true,
            contactPerson: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            items: true,
            goodsReceipts: true,
          },
        },
      },
      orderBy,
      take: params?.take ?? 50,
      skip: params?.skip ?? 0,
    }),
    db.purchaseOrder.count({ where }),
  ]);

  return { orders, total };
}

export async function getPurchaseOrderById(id: string) {
  const user = await requireActiveUser();
  requirePermission(user, "purchase:read");

  const order = await db.purchaseOrder.findUnique({
    where: { id },
    include: {
      warehouse: true,
      supplier: true,
      createdBy: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              brandName: true,
              baseUnitName: true,
              size: true,
            },
          },
          productUnit: {
            select: {
              id: true,
              name: true,
              factor: true,
            },
          },
        },
        orderBy: { id: "asc" },
      },
      goodsReceipts: {
        select: {
          id: true,
          number: true,
          receivedDate: true,
          receivedBy: {
            select: {
              name: true,
            },
          },
        },
        orderBy: { receivedDate: "desc" },
      },
    },
  });

  if (!order) return null;
  await assertWarehouseAccess(user, order.warehouseId);

  return order;
}

// ==========================================
// Goods Receipts Queries
// ==========================================

export async function getGoodsReceipts(
  warehouseId: string,
  params?: {
    supplierId?: string;
    search?: string;
    sortBy?: string;
    sortDirection?: string;
    take?: number;
    skip?: number;
  }
) {
  const user = await requireActiveUser();
  requirePermission(user, "purchase:read");
  assertWarehouseAccess(user, warehouseId);

  const where: Prisma.GoodsReceiptWhereInput = {
    warehouseId,
  };

  if (params?.supplierId) {
    where.supplierId = params.supplierId;
  }

  if (params?.search) {
    const term = params.search.trim();
    where.OR = [
      { number: { contains: term, mode: "insensitive" } },
      { supplierInvoiceNo: { contains: term, mode: "insensitive" } },
      { supplier: { name: { contains: term, mode: "insensitive" } } },
      {
        purchaseOrder: {
          number: { contains: term, mode: "insensitive" },
        },
      },
    ];
  }

  const sortBy = parseSortField(
    params?.sortBy,
    ["number", "supplier", "receivedDate", "supplierInvoiceNo"] as const,
    "receivedDate"
  );
  const direction = parseSortDirection(params?.sortDirection);
  const orderBy: Prisma.GoodsReceiptOrderByWithRelationInput =
    sortBy === "supplier"
      ? { supplier: { name: direction } }
      : sortBy === "supplierInvoiceNo"
        ? { supplierInvoiceNo: direction }
        : sortBy === "number"
          ? { number: direction }
          : { receivedDate: direction };

  const [receipts, total] = await Promise.all([
    db.goodsReceipt.findMany({
      where,
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
          },
        },
        purchaseOrder: {
          select: {
            id: true,
            number: true,
          },
        },
        receivedBy: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            items: true,
            invoices: true,
          },
        },
      },
      orderBy,
      take: params?.take ?? 50,
      skip: params?.skip ?? 0,
    }),
    db.goodsReceipt.count({ where }),
  ]);

  return { receipts, total };
}

export async function getGoodsReceiptById(id: string) {
  const user = await requireActiveUser();
  requirePermission(user, "purchase:read");

  const receipt = await db.goodsReceipt.findUnique({
    where: { id },
    include: {
      warehouse: true,
      supplier: true,
      purchaseOrder: {
        select: {
          id: true,
          number: true,
        },
      },
      receivedBy: {
        select: {
          id: true,
          name: true,
        },
      },
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              brandName: true,
              baseUnitName: true,
              size: true,
              storageCondition: true,
            },
          },
          productUnit: {
            select: {
              id: true,
              name: true,
              factor: true,
            },
          },
          batch: {
            select: {
              id: true,
              batchNumber: true,
              expiryDate: true,
              quantityOnHand: true,
            },
          },
        },
        orderBy: { id: "asc" },
      },
      invoices: {
        select: {
          id: true,
          invoiceNo: true,
          status: true,
          amount: true,
          paidAmount: true,
        },
      },
    },
  });

  if (!receipt) return null;
  await assertWarehouseAccess(user, receipt.warehouseId);

  return receipt;
}

// ==========================================
// Supplier Invoices & Payables Queries
// ==========================================

export async function getSupplierInvoices(
  warehouseId: string,
  params?: {
    status?: SupplierInvoiceStatus;
    supplierId?: string;
    search?: string;
    sortBy?: string;
    sortDirection?: string;
    take?: number;
    skip?: number;
  }
) {
  const user = await requireActiveUser();
  requirePermission(user, "supplierInvoice:read");
  assertWarehouseAccess(user, warehouseId);

  const where: Prisma.SupplierInvoiceWhereInput = {
    warehouseId,
  };

  if (params?.status) {
    where.status = params.status;
  }

  if (params?.supplierId) {
    where.supplierId = params.supplierId;
  }

  if (params?.search) {
    const term = params.search.trim();
    where.OR = [
      { invoiceNo: { contains: term, mode: "insensitive" } },
      { supplier: { name: { contains: term, mode: "insensitive" } } },
    ];
  }

  const sortBy = parseSortField(
    params?.sortBy,
    ["invoiceNo", "supplier", "invoiceDate", "status", "amount"] as const,
    "invoiceDate"
  );
  const direction = parseSortDirection(params?.sortDirection);
  const orderBy: Prisma.SupplierInvoiceOrderByWithRelationInput =
    sortBy === "supplier"
      ? { supplier: { name: direction } }
      : sortBy === "invoiceNo"
        ? { invoiceNo: direction }
        : sortBy === "status"
          ? { status: direction }
          : sortBy === "amount"
            ? { amount: direction }
            : { invoiceDate: direction };

  const [invoices, total] = await Promise.all([
    db.supplierInvoice.findMany({
      where,
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
        goodsReceipt: {
          select: {
            id: true,
            number: true,
          },
        },
        _count: {
          select: {
            payments: true,
          },
        },
      },
      orderBy,
      take: params?.take ?? 50,
      skip: params?.skip ?? 0,
    }),
    db.supplierInvoice.count({ where }),
  ]);

  return { invoices, total };
}

export async function getSupplierInvoiceById(id: string) {
  const user = await requireActiveUser();
  requirePermission(user, "supplierInvoice:read");

  const invoice = await db.supplierInvoice.findUnique({
    where: { id },
    include: {
      warehouse: true,
      supplier: true,
      goodsReceipt: {
        select: {
          id: true,
          number: true,
          receivedDate: true,
        },
      },
      createdBy: {
        select: {
          id: true,
          name: true,
        },
      },
      payments: {
        include: {
          createdBy: {
            select: {
              name: true,
            },
          },
        },
        orderBy: { paidAt: "desc" },
      },
    },
  });

  if (!invoice) return null;
  assertWarehouseAccess(user, invoice.warehouseId);

  return invoice;
}

export async function getPayablesSummary(warehouseId: string) {
  const user = await requireActiveUser();
  requirePermission(user, "supplierInvoice:read");
  assertWarehouseAccess(user, warehouseId);

  const today = new Date();

  // All non-paid invoices for this warehouse
  const unpaidInvoices = await db.supplierInvoice.findMany({
    where: {
      warehouseId,
      status: {
        in: [
          SupplierInvoiceStatus.UNPAID,
          SupplierInvoiceStatus.PARTIALLY_PAID,
        ],
      },
    },
    include: {
      supplier: {
        select: {
          id: true,
          name: true,
          phone: true,
          paymentTermsDays: true,
        },
      },
    },
    orderBy: { dueDate: "asc" },
  });

  let totalOutstanding = new Prisma.Decimal(0);
  let totalOverdue = new Prisma.Decimal(0);

  // Group by supplier
  const supplierMap = new Map<
    string,
    {
      supplierId: string;
      supplierName: string;
      supplierPhone: string | null;
      unpaidInvoicesCount: number;
      totalOutstanding: Prisma.Decimal;
      totalOverdue: Prisma.Decimal;
      earliestDueDate: Date | null;
    }
  >();

  for (const inv of unpaidInvoices) {
    const balance = inv.amount.minus(inv.paidAmount);
    totalOutstanding = totalOutstanding.plus(balance);

    const isOverdue = inv.dueDate ? inv.dueDate < today : false;
    if (isOverdue) {
      totalOverdue = totalOverdue.plus(balance);
    }

    const current = supplierMap.get(inv.supplierId) || {
      supplierId: inv.supplierId,
      supplierName: inv.supplier.name,
      supplierPhone: inv.supplier.phone,
      unpaidInvoicesCount: 0,
      totalOutstanding: new Prisma.Decimal(0),
      totalOverdue: new Prisma.Decimal(0),
      earliestDueDate: null,
    };

    current.unpaidInvoicesCount += 1;
    current.totalOutstanding = current.totalOutstanding.plus(balance);
    if (isOverdue) {
      current.totalOverdue = current.totalOverdue.plus(balance);
    }
    if (inv.dueDate) {
      if (!current.earliestDueDate || inv.dueDate < current.earliestDueDate) {
        current.earliestDueDate = inv.dueDate;
      }
    }

    supplierMap.set(inv.supplierId, current);
  }

  return {
    totalOutstanding: totalOutstanding.toFixed(2),
    totalOverdue: totalOverdue.toFixed(2),
    unpaidCount: unpaidInvoices.length,
    supplierBalances: Array.from(supplierMap.values()).map((s) => ({
      ...s,
      totalOutstanding: s.totalOutstanding.toFixed(2),
      totalOverdue: s.totalOverdue.toFixed(2),
    })),
    unpaidInvoices: unpaidInvoices.map((inv) => ({
      id: inv.id,
      invoiceNo: inv.invoiceNo,
      supplierName: inv.supplier.name,
      supplierId: inv.supplierId,
      invoiceDate: inv.invoiceDate,
      dueDate: inv.dueDate,
      amount: inv.amount.toFixed(2),
      paidAmount: inv.paidAmount.toFixed(2),
      balanceDue: inv.amount.minus(inv.paidAmount).toFixed(2),
      status: inv.status,
      isOverdue: inv.dueDate ? inv.dueDate < today : false,
    })),
  };
}
