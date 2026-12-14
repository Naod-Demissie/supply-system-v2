"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { Eye } from "lucide-react";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { DateFilterDropdown } from "@/components/shared/DateFilterDropdown";
import type { SortDirection } from "@/lib/table-sorting";

export interface OrderListItem {
  id: string;
  number: string;
  status: string;
  paymentMethod: string;
  paymentVerification: string;
  total: string | number;
  createdAt: string;
  customer: { id: string; code: string; businessName: string; phone: string };
  warehouse: { id: string; name: string; code: string } | null;
  _count: { items: number };
}

export function OrdersListClient({
  items,
  totalCount,
  page,
  pageSize,
  sortBy,
  sortDirection,
  initialStatus,
  initialQ,
}: {
  items: OrderListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  sortBy: string;
  sortDirection: SortDirection;
  initialStatus?: string;
  initialQ?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const q = searchParams.get("q") ?? initialQ ?? "";
  const status = searchParams.get("status") ?? initialStatus ?? "ALL";
  const date = searchParams.get("date") ?? "";
  const dateFrom = searchParams.get("dateFrom") ?? "";
  const dateTo = searchParams.get("dateTo") ?? "";

  const updateFilters = (updates: Record<string, string | null>) => {
    const sp = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value) sp.set(key, value);
      else sp.delete(key);
    });
    sp.set("page", "1");
    const qs = sp.toString();
    startTransition(() => router.replace(qs ? `/orders?${qs}` : "/orders"));
  };

  const applyFilter = (nextQ = q, nextStatus = status) => {
    updateFilters({
      q: nextQ.trim() ? nextQ.trim() : null,
      status: nextStatus && nextStatus !== "ALL" ? nextStatus : null,
    });
  };

  const resetFilters = () => {
    const sp = new URLSearchParams(searchParams.toString());
    ["q", "status", "date", "dateFrom", "dateTo", "page"].forEach((key) =>
      sp.delete(key)
    );
    const qs = sp.toString();
    startTransition(() => router.replace(qs ? `/orders?${qs}` : "/orders"));
  };

  const changeSort = (field: string) => {
    const direction =
      sortBy === field && sortDirection === "asc" ? "desc" : "asc";
    const sp = new URLSearchParams(searchParams.toString());
    sp.set("sortBy", field);
    sp.set("sortDirection", direction);
    sp.set("page", "1");
    startTransition(() => router.replace(`/orders?${sp.toString()}`));
  };

  const changePage = (nextPage: number) => {
    const sp = new URLSearchParams(searchParams.toString());
    sp.set("page", String(nextPage));
    startTransition(() => router.replace(`/orders?${sp.toString()}`));
  };

  const changePageSize = (nextPageSize: number) => {
    const sp = new URLSearchParams(searchParams.toString());
    sp.set("pageSize", String(nextPageSize));
    sp.set("page", "1");
    startTransition(() => router.replace(`/orders?${sp.toString()}`));
  };

  return (
    <div className="space-y-4">
      <TableFilterToolbar
        search={q}
        onSearchChange={(value) => applyFilter(value)}
        searchPlaceholder="Search order #, customer, phone..."
        isFiltered={Boolean(
          q.trim() ||
            (status && status !== "ALL") ||
            date ||
            dateFrom ||
            dateTo
        )}
        resetLabel={"Clear filters"}
        onReset={resetFilters}
        isLoading={isPending}
      >
        <TableSelectFilter
          value={status}
          label="Filter status"
          options={[
            { value: "ALL", label: "All Statuses" },
            { value: "PENDING", label: "Pending" },
            { value: "CONFIRMED", label: "Confirmed" },
            { value: "PENDING_DISPATCH", label: "Pending Dispatch" },
            { value: "DISPATCHED", label: "Dispatched" },
            { value: "DELIVERED", label: "Delivered" },
            { value: "CANCELLED", label: "Cancelled" },
          ]}
          onValueChange={(next) => {
            applyFilter(q, next);
          }}
        />
        <DateFilterDropdown
          date={date}
          dateFrom={dateFrom}
          dateTo={dateTo}
          onChange={updateFilters}
        />
      </TableFilterToolbar>

      {items.length === 0 ? (
        <div className="rounded-md border border-border bg-card">
          <TableEmptyState description="No online orders found." />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {items.map((order) => (
              <Link
                key={order.id}
                href={`/orders/${order.id}`}
                className="block space-y-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/50"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground">{order.number}</div>
                    <div className="text-xs text-muted-foreground">
                      {order.customer.businessName} Â· {order.customer.phone}
                    </div>
                  </div>
                  <Badge variant="outline">{order.status.replace("_", " ")}</Badge>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-border pt-2 text-xs text-muted-foreground">
                  <span>
                    {new Date(order.createdAt).toLocaleDateString()} Â·{" "}
                    {order._count.items} item(s)
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-foreground">
                    {Number(order.total).toFixed(2)} ETB
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <div className="hidden overflow-hidden rounded-md border border-border bg-card md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/50 text-left text-xs font-medium uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">
                      <TableSortHeader
                        field="number"
                        title="Order #"
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={changeSort}
                      />
                    </th>
                    <th className="px-4 py-3">
                      <TableSortHeader
                        field="customer"
                        title="Customer"
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={changeSort}
                      />
                    </th>
                    <th className="px-4 py-3">
                      <TableSortHeader
                        field="paymentMethod"
                        title="Payment"
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={changeSort}
                      />
                    </th>
                    <th className="px-4 py-3">
                      <TableSortHeader
                        field="status"
                        title="Status"
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={changeSort}
                      />
                    </th>
                    <th className="px-4 py-3 text-right">
                      <TableSortHeader
                        field="total"
                        title="Total"
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={changeSort}
                        className="ml-auto"
                      />
                    </th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((order) => (
                    <tr key={order.id} className="transition-colors hover:bg-muted/40">
                      <td className="px-4 py-3 font-medium">
                        <Link
                          href={`/orders/${order.id}`}
                          className="text-primary hover:underline"
                        >
                          {order.number}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {new Date(order.createdAt).toLocaleDateString()} Â·{" "}
                          {order._count.items} item(s)
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{order.customer.businessName}</div>
                        <div className="text-xs text-muted-foreground">
                          {order.customer.phone}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs">
                          {order.paymentMethod.replace("_", " ")}
                        </div>
                        <Badge variant="secondary" className="mt-0.5 text-[11px]">
                          {order.paymentVerification.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{order.status.replace("_", " ")}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {Number(order.total).toFixed(2)} ETB
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/orders/${order.id}`}
                          className={buttonVariants({ size: "sm", variant: "outline" })}
                        >
                          <Eye className="mr-1 h-3.5 w-3.5" />
                          Manage
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
      <TablePagination
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        isLoading={isPending}
        onPageChange={changePage}
        onPageSizeChange={changePageSize}
      />
    </div>
  );
}
