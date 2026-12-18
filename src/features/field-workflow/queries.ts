import { db } from "@/lib/db";
import { IssueStatus, ReturnStatus, Role, type Prisma } from "@prisma/client";
import { requireActiveUser } from "@/lib/auth/session";
import {
  assertWarehouseAccess,
  ForbiddenError,
  NotFoundError,
  requirePermission,
  getWarehouseScope,
} from "@/lib/rbac/guards";
import { canAny } from "@/lib/rbac/permissions";
import { getProfilePhotoRouteUrl } from "@/lib/staff/profile-photo";

export interface WorkflowDateFilter {
  from?: Date;
  toExclusive?: Date;
  salesUserId?: string;
  q?: string;
  status?: string;
}

export async function listWorkflowSalesReps() {
  const user = await requireActiveUser();
  if (user.role === Role.SALES) {
    return [];
  }
  return db.user.findMany({
    where: { role: Role.SALES, isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

export async function listStockRequests(
  dateFilter: WorkflowDateFilter = {},
  pendingOnly = false
) {
  const user = await requireActiveUser();
  requirePermission(
    user,
    user.role === Role.SALES ? "request:create" : "request:manage"
  );
  const where: Prisma.StockRequestWhereInput = {
    ...(user.role === Role.SALES
      ? { salesUserId: user.id, status: { not: "CONVERTED" } }
      : {
          ...(pendingOnly ? { status: "PENDING" } : {}),
          ...(dateFilter.salesUserId
            ? { salesUserId: dateFilter.salesUserId }
            : {}),
        }),
    ...(dateFilter.from || dateFilter.toExclusive
      ? {
          createdAt: {
            ...(dateFilter.from ? { gte: dateFilter.from } : {}),
            ...(dateFilter.toExclusive ? { lt: dateFilter.toExclusive } : {}),
          },
        }
      : {}),
  };
  const requests = await db.stockRequest.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      number: true,
      salesUserId: true,
      status: true,
      notes: true,
      issueId: true,
      createdAt: true,
      salesUser: { select: { id: true, name: true, image: true } },
      issue: { select: { id: true, number: true, status: true } },
      items: {
        select: {
          quantity: true,
          product: { select: { id: true, name: true, sku: true } },
          productUnit: { select: { id: true, name: true, factor: true } },
        },
      },
    },
  });
  return requests.map((req) => ({
    ...req,
    salesUser: {
      id: req.salesUser.id,
      name: req.salesUser.name,
      photoUrl: getProfilePhotoRouteUrl(req.salesUser.id, req.salesUser.image),
    },
  }));
}

export async function getStockRequestForIssue(id: string) {
  const user = await requireActiveUser();
  requirePermission(user, "request:manage");
  const request = await db.stockRequest.findUnique({
    where: { id },
    select: {
      id: true,
      number: true,
      salesUserId: true,
      status: true,
      notes: true,
      salesUser: { select: { id: true, name: true } },
      items: {
        select: {
          productId: true,
          productUnitId: true,
          quantity: true,
          product: { select: { name: true } },
          productUnit: { select: { name: true } },
        },
      },
    },
  });
  if (!request || request.status !== "PENDING") {
    throw new NotFoundError("Pending stock request not found");
  }
  return request;
}

export async function listStockIssues(dateFilter: WorkflowDateFilter = {}) {
  const user = await requireActiveUser();
  requirePermission(user, "issue:read");
  const scope = await getWarehouseScope(user);
  const q = dateFilter.q?.trim();
  const where: Prisma.StockIssueWhereInput = {
    ...(user.role === Role.SALES
      ? { salesUserId: user.id }
      : {
          ...(scope.all ? {} : { warehouseId: { in: scope.warehouseIds } }),
          ...(dateFilter.salesUserId
            ? { salesUserId: dateFilter.salesUserId }
            : {}),
        }),
    ...(dateFilter.status
      ? { status: dateFilter.status as IssueStatus }
      : {}),
    ...(q
      ? {
          OR: [
            { number: { contains: q, mode: "insensitive" } },
            { salesUser: { name: { contains: q, mode: "insensitive" } } },
            {
              items: {
                some: {
                  product: { name: { contains: q, mode: "insensitive" } },
                },
              },
            },
          ],
        }
      : {}),
    ...(dateFilter.from || dateFilter.toExclusive
      ? {
          createdAt: {
            ...(dateFilter.from ? { gte: dateFilter.from } : {}),
            ...(dateFilter.toExclusive ? { lt: dateFilter.toExclusive } : {}),
          },
        }
      : {}),
  };

  const issues = await db.stockIssue.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      number: true,
      status: true,
      purpose: true,
      createdAt: true,
      warehouse: { select: { id: true, name: true, code: true } },
      vanWarehouse: { select: { id: true, name: true, code: true } },
      salesUser: { select: { id: true, name: true, image: true } },
      items: {
        select: {
          id: true,
          quantity: true,
          product: { select: { id: true, name: true, baseUnitName: true } },
        },
      },
    },
  });
  return issues.map((issue) => ({
    ...issue,
    salesUser: {
      id: issue.salesUser.id,
      name: issue.salesUser.name,
      photoUrl: getProfilePhotoRouteUrl(
        issue.salesUser.id,
        issue.salesUser.image
      ),
    },
  }));
}

export async function getStockIssueFormOptions() {
  const user = await requireActiveUser();
  requirePermission(user, "issue:create");
  const scope = await getWarehouseScope(user);
  const warehouseWhere: Prisma.WarehouseWhereInput = {
    kind: "WAREHOUSE",
    isActive: true,
    ...(!scope.all ? { id: { in: scope.warehouseIds } } : {}),
  };

  const [warehouses, salesReps, vans, products] = await Promise.all([
    db.warehouse.findMany({
      where: warehouseWhere,
      orderBy: { name: "asc" },
      select: { id: true, name: true, code: true },
    }),
    db.user.findMany({
      where: { role: Role.SALES, isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, image: true },
    }),
    db.warehouse.findMany({
      where: { kind: "VAN", isActive: true, ownerUserId: { not: null } },
      select: { ownerUserId: true, code: true },
    }),
    db.product.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        imageUrl: true,
        baseUnitName: true,
        units: {
          select: { id: true, name: true, factor: true, defaultPrice: true },
          orderBy: { factor: "asc" },
        },
      },
    }),
  ]);
  const vanPlateByOwner = new Map(
    vans.map((van) => [van.ownerUserId!, van.code])
  );
  const stockAvailability =
    warehouses.length > 0 && products.length > 0
      ? await db.stockBatch.groupBy({
          by: ["warehouseId", "productId"],
          where: {
            warehouseId: { in: warehouses.map((warehouse) => warehouse.id) },
            productId: { in: products.map((product) => product.id) },
            quantityOnHand: { gt: 0 },
          },
          _sum: { quantityOnHand: true },
        })
      : [];

  return {
    warehouses,
    salesReps: salesReps.map((rep) => ({
      id: rep.id,
      name: rep.name,
      photoUrl: getProfilePhotoRouteUrl(rep.id, rep.image),
      vanPlate: vanPlateByOwner.get(rep.id) ?? null,
    })),
    products: products.map((product) => ({
      ...product,
      units: product.units.map((unit) => ({
        ...unit,
        defaultPrice: Number(unit.defaultPrice),
      })),
    })),
    stockAvailability: stockAvailability.map((stock) => ({
      warehouseId: stock.warehouseId,
      productId: stock.productId,
      quantity: stock._sum.quantityOnHand ?? 0,
    })),
  };
}

export async function getStockIssueById(id: string) {
  const user = await requireActiveUser();
  requirePermission(user, "issue:read");
  const issue = await db.stockIssue.findUnique({
    where: { id },
    include: {
      warehouse: { select: { id: true, name: true, code: true } },
      vanWarehouse: { select: { id: true, name: true, code: true } },
      salesUser: { select: { id: true, name: true } },
      createdBy: { select: { id: true, name: true } },
      approvedBy: { select: { id: true, name: true } },
      receivedBy: { select: { id: true, name: true } },
      resolvedBy: { select: { id: true, name: true } },
      request: { select: { number: true } },
      items: {
        orderBy: [{ reloadNumber: "asc" }, { createdAt: "asc" }],
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              baseUnitName: true,
              imageUrl: true,
              units: {
                select: {
                  id: true,
                  name: true,
                  factor: true,
                  defaultPrice: true,
                },
                orderBy: { factor: "asc" },
              },
            },
          },
          batch: { select: { id: true, batchNumber: true, expiryDate: true } },
        },
      },
    },
  });
  if (!issue) return null;
  if (user.role === Role.SALES && issue.salesUserId !== user.id) {
    throw new NotFoundError("Stock issue not found");
  }
  if (user.role !== Role.SALES) {
    await assertWarehouseAccess(user, issue.warehouseId);
  }
  return issue;
}

export async function listStockReturns(dateFilter: WorkflowDateFilter = {}) {
  const user = await requireActiveUser();
  if (
    !canAny(user.role, [
      "issue:read",
      "return:create",
      "return:count",
      "return:acknowledge",
    ])
  ) {
    throw new ForbiddenError();
  }
  const scope = await getWarehouseScope(user);
  const q = dateFilter.q?.trim();
  const where: Prisma.StockReturnWhereInput = {
    ...(user.role === Role.SALES
      ? { salesUserId: user.id }
      : {
          ...(scope.all ? {} : { warehouseId: { in: scope.warehouseIds } }),
          ...(dateFilter.salesUserId
            ? { salesUserId: dateFilter.salesUserId }
            : {}),
        }),
    ...(dateFilter.status
      ? { status: dateFilter.status as ReturnStatus }
      : {}),
    ...(q
      ? {
          OR: [
            { number: { contains: q, mode: "insensitive" } },
            { salesUser: { name: { contains: q, mode: "insensitive" } } },
            {
              items: {
                some: {
                  product: { name: { contains: q, mode: "insensitive" } },
                },
              },
            },
          ],
        }
      : {}),
    ...(dateFilter.from || dateFilter.toExclusive
      ? {
          submittedAt: {
            ...(dateFilter.from ? { gte: dateFilter.from } : {}),
            ...(dateFilter.toExclusive ? { lt: dateFilter.toExclusive } : {}),
          },
        }
      : {}),
  };

  const returns = await db.stockReturn.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      number: true,
      status: true,
      submittedAt: true,
      vanWarehouse: { select: { id: true, name: true, code: true } },
      warehouse: { select: { id: true, name: true, code: true } },
      salesUser: { select: { id: true, name: true, image: true } },
      items: {
        select: {
          id: true,
          declaredQty: true,
          product: { select: { id: true, name: true, baseUnitName: true } },
        },
      },
    },
  });
  return returns.map((ret) => ({
    ...ret,
    salesUser: {
      id: ret.salesUser.id,
      name: ret.salesUser.name,
      photoUrl: getProfilePhotoRouteUrl(ret.salesUser.id, ret.salesUser.image),
    },
  }));
}

export async function getInventoryReturnFormOptions() {
  const user = await requireActiveUser();
  requirePermission(user, "return:create");

  const scope = await getWarehouseScope(user);
  const warehouseWhere: Prisma.WarehouseWhereInput = {
    kind: "WAREHOUSE",
    isActive: true,
    ...(!scope.all ? { id: { in: scope.warehouseIds } } : {}),
  };
  const [warehouses, vans] = await Promise.all([
    db.warehouse.findMany({
      where: warehouseWhere,
      orderBy: { name: "asc" },
      select: { id: true, name: true, code: true },
    }),
    db.warehouse.findMany({
      where: {
        kind: "VAN",
        isActive: true,
        ownerUser: {
          role: Role.SALES,
          isActive: true,
          ...(user.role === Role.SALES ? { id: user.id } : {}),
        },
        stockBatches: { some: { quantityOnHand: { gt: 0 } } },
      },
      orderBy: { ownerUser: { name: "asc" } },
      select: {
        id: true,
        ownerUser: { select: { id: true, name: true, image: true } },
        stockBatches: {
          where: { quantityOnHand: { gt: 0 } },
          orderBy: [{ expiryDate: "asc" }, { receivedAt: "asc" }],
          select: {
            id: true,
            quantityOnHand: true,
            product: {
              select: {
                id: true,
                name: true,
                imageUrl: true,
                baseUnitName: true,
                units: {
                  select: {
                    id: true,
                    name: true,
                    factor: true,
                    defaultPrice: true,
                  },
                  orderBy: { factor: "asc" },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  const vanIds = vans.map((van) => van.id);
  const [latestReturns, issueItems] =
    vanIds.length > 0
      ? await Promise.all([
          db.stockReturn.groupBy({
            by: ["vanWarehouseId"],
            where: {
              vanWarehouseId: { in: vanIds },
              status: "COMPLETED",
            },
            _max: { completedAt: true },
          }),
          db.stockIssueItem.findMany({
            where: {
              isDraft: false,
              issue: {
                vanWarehouseId: { in: vanIds },
                status: { notIn: ["DRAFT", "CANCELLED"] },
              },
            },
            select: {
              productId: true,
              quantity: true,
              createdAt: true,
              issue: {
                select: { vanWarehouseId: true, createdAt: true },
              },
            },
          }),
        ])
      : [[], []];

  const lastReturnAtByVan = new Map(
    latestReturns.map((r) => [r.vanWarehouseId, r._max.completedAt])
  );

  const issuedByVanAndProduct = new Map<string, Record<string, number>>();
  for (const item of issueItems) {
    const vanId = item.issue.vanWarehouseId;
    const cutoff = lastReturnAtByVan.get(vanId);
    if (cutoff && item.createdAt <= cutoff) continue;
    const map = issuedByVanAndProduct.get(vanId) ?? {};
    map[item.productId] = (map[item.productId] ?? 0) + item.quantity;
    issuedByVanAndProduct.set(vanId, map);
  }

  return {
    warehouses,
    vans: vans.map((van) => ({
      ...van,
      issuedByProduct: issuedByVanAndProduct.get(van.id) ?? {},
      ownerUser: van.ownerUser
        ? {
            id: van.ownerUser.id,
            name: van.ownerUser.name,
            photoUrl: getProfilePhotoRouteUrl(
              van.ownerUser.id,
              van.ownerUser.image
            ),
          }
        : null,
      stockBatches: van.stockBatches.map((batch) => ({
        ...batch,
        product: {
          ...batch.product,
          units: batch.product.units.map((unit) => ({
            ...unit,
            defaultPrice: Number(unit.defaultPrice),
          })),
        },
      })),
    })),
  };
}

export async function getStockReturnById(id: string) {
  const user = await requireActiveUser();
  if (
    user.role !== Role.SALES &&
    !canAny(user.role, ["issue:read", "return:count"])
  ) {
    throw new ForbiddenError();
  }
  const stockReturn = await db.stockReturn.findUnique({
    where: { id },
    include: {
      vanWarehouse: { select: { id: true, name: true, code: true } },
      warehouse: { select: { id: true, name: true, code: true } },
      salesUser: { select: { id: true, name: true } },
      countedBy: { select: { id: true, name: true } },
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              baseUnitName: true,
              imageUrl: true,
              units: {
                select: {
                  id: true,
                  name: true,
                  factor: true,
                  defaultPrice: true,
                },
                orderBy: { factor: "asc" },
                take: 1,
              },
            },
          },
          batch: { select: { id: true, batchNumber: true, expiryDate: true } },
        },
      },
    },
  });
  if (!stockReturn) return null;
  if (user.role === Role.SALES) {
    if (stockReturn.salesUserId !== user.id) return null;
  } else {
    await assertWarehouseAccess(user, stockReturn.warehouseId);
  }

  const prevCompletedReturn = await db.stockReturn.findFirst({
    where: {
      vanWarehouseId: stockReturn.vanWarehouseId,
      status: "COMPLETED",
      id: { not: stockReturn.id },
      completedAt: { lt: stockReturn.createdAt },
    },
    orderBy: { completedAt: "desc" },
    select: { completedAt: true },
  });

  const issueItems = await db.stockIssueItem.findMany({
    where: {
      isDraft: false,
      createdAt: {
        lte: stockReturn.createdAt,
        ...(prevCompletedReturn?.completedAt
          ? { gt: prevCompletedReturn.completedAt }
          : {}),
      },
      issue: {
        vanWarehouseId: stockReturn.vanWarehouseId,
        status: { notIn: ["DRAFT", "CANCELLED"] },
      },
    },
    select: {
      productId: true,
      quantity: true,
    },
  });

  const issuedByProduct: Record<string, number> = {};
  for (const item of issueItems) {
    issuedByProduct[item.productId] =
      (issuedByProduct[item.productId] ?? 0) + item.quantity;
  }

  return { ...stockReturn, issuedByProduct };
}

export async function listVanInventories() {
  const user = await requireActiveUser();
  requirePermission(user, "stock:read");
  const vans = await db.warehouse.findMany({
    where: { kind: "VAN", isActive: true },
    orderBy: { name: "asc" },
    include: {
      ownerUser: { select: { id: true, name: true, phone: true, image: true } },
      stockBatches: {
        where: { quantityOnHand: { gt: 0 } },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              baseUnitName: true,
              imageUrl: true,
            },
          },
        },
        orderBy: { expiryDate: "asc" },
      },
    },
  });
  return vans;
}
