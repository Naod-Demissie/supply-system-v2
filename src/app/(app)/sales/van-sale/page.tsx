import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getFieldCustomerWhere } from "@/features/field/customer-scope";
import { SalesVanSaleClient } from "@/components/sales/SalesVanSaleClient";

export default async function SalesVanSalePage({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string; visitId?: string }>;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "field:access");
  const sp = await searchParams;

  const [setting, customerWhere] = await Promise.all([
    db.setting.findUnique({
      where: { id: "singleton" },
      select: {
        vatRate: true,
        pricesIncludeVat: true,
        overdueGraceDays: true,
        blockSaleOnOverdue: true,
        blockNearExpiryDays: true,
      },
    }),
    getFieldCustomerWhere(user.id),
  ]);
  const overdueCutoff = new Date();
  overdueCutoff.setDate(
    overdueCutoff.getDate() - (setting?.overdueGraceDays ?? 0)
  );
  const nearExpiryCutoff = new Date();
  nearExpiryCutoff.setDate(
    nearExpiryCutoff.getDate() + (setting?.blockNearExpiryDays ?? 0)
  );

  const [customers, van, bankAccounts] = await Promise.all([
    db.customer.findMany({
      where: customerWhere,
      orderBy: { businessName: "asc" },
      select: {
        id: true,
        businessName: true,
        email: true,
        source: true,
        creditEnabled: true,
        creditLimit: true,
        balance: true,
        sales: {
          where: {
            status: "COMPLETED",
            amountDue: { gt: 0 },
            dueDate: { lt: overdueCutoff },
          },
          select: { id: true },
        },
        salesOrders: {
          where: { status: "DISPATCHED" },
          orderBy: { dispatchedAt: "desc" },
          take: 1,
          select: {
            id: true,
            number: true,
            items: {
              select: {
                productId: true,
                productUnitId: true,
                quantity: true,
                confirmedQuantity: true,
              },
            },
          },
        },
      },
    }),
    db.warehouse.findFirst({
      where: { kind: "VAN", ownerUserId: user.id, isActive: true },
      select: {
        id: true,
        stockBatches: {
          where: {
            quantityOnHand: { gt: 0 },
            expiryDate: { gt: nearExpiryCutoff },
          },
          select: {
            productId: true,
            quantityOnHand: true,
            expiryDate: true,
          },
        },
      },
    }),
    db.bankAccount.findMany({
      where: { isActive: true, type: "BANK" },
      orderBy: [{ bankName: "asc" }, { name: "asc" }],
      select: { id: true, bankName: true, name: true, accountNumber: true },
    }),
  ]);

  const stockByProduct = new Map<string, number>();
  const earliestExpiryByProduct = new Map<string, Date>();
  for (const batch of van?.stockBatches ?? []) {
    stockByProduct.set(
      batch.productId,
      (stockByProduct.get(batch.productId) ?? 0) + batch.quantityOnHand
    );
    const earliest = earliestExpiryByProduct.get(batch.productId);
    if (!earliest || batch.expiryDate < earliest) {
      earliestExpiryByProduct.set(batch.productId, batch.expiryDate);
    }
  }
  const products = stockByProduct.size
    ? await db.product.findMany({
        where: { id: { in: [...stockByProduct.keys()] }, isActive: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          baseUnitName: true,
          vatApplicable: true,
          chargeDelivery: true,
          deliveryFee: true,
          units: {
            orderBy: { factor: "asc" },
            select: { id: true, name: true, factor: true, defaultPrice: true },
          },
        },
      })
    : [];

  return (
    <div className="space-y-6">
      <SalesVanSaleClient
        customers={customers.map((customer) => ({
          id: customer.id,
          businessName: customer.businessName,
          email: customer.email,
          source: customer.source,
          creditEnabled: customer.creditEnabled,
          creditLimit: customer.creditLimit.toString(),
          balance: customer.balance.toString(),
          hasOverdueInvoices:
            (setting?.blockSaleOnOverdue ?? true) && customer.sales.length > 0,
          dispatchedOrder: customer.salesOrders[0]
            ? {
                id: customer.salesOrders[0].id,
                number: customer.salesOrders[0].number,
                items: customer.salesOrders[0].items.map((item) => ({
                  productId: item.productId,
                  productUnitId: item.productUnitId,
                  quantity: item.confirmedQuantity ?? item.quantity,
                })),
              }
            : null,
        }))}
        products={products.map((p) => ({
          id: p.id,
          name: p.name,
          baseUnitName: p.baseUnitName,
          vatApplicable: p.vatApplicable,
          chargeDelivery: p.chargeDelivery,
          deliveryFee: p.deliveryFee?.toString() ?? "0",
          availableBaseQuantity: stockByProduct.get(p.id) ?? 0,
          earliestExpiry:
            earliestExpiryByProduct.get(p.id)?.toISOString() ?? null,
          units: p.units.map((u) => ({
            id: u.id,
            name: u.name,
            factor: u.factor,
            defaultPrice: u.defaultPrice.toString(),
          })),
        }))}
        bankAccounts={bankAccounts}
        vatRate={setting?.vatRate.toString() ?? "15.00"}
        pricesIncludeVat={setting?.pricesIncludeVat ?? false}
        initialCustomerId={sp.customerId}
        visitId={sp.visitId}
      />
    </div>
  );
}
