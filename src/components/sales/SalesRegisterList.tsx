"use client";

import { useTransition } from "react";
import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  Plus,
  Receipt,
  TrendingUp,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { DateFilterDropdown } from "@/components/shared/DateFilterDropdown";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import type { PaymentMethod } from "@prisma/client";

interface SaleRow {
  id: string;
  receiptNo: string;
  soldAt: Date | string;
  status: string;
  total: string | number;
  amountDue: string | number;
  warehouse: { id: string; name: string; code: string };
  soldBy: { id: string; name: string; image?: string | null };
  customer?: { id: string; businessName: string; phone: string | null } | null;
  payments: Array<{ id: string; method: PaymentMethod }>;
  _count: { items: number };
}

interface SalesSummaryData {
  totalRevenue: string;
  totalVat: string;
  cashAmount: string;
  digitalAmount: string;
  creditDue: string;
  totalCount: number;
}

export interface SalesRegisterListProps {
  sales: SaleRow[];
  totalCount: number;
  page: number;
  pageSize: number;
  summary: SalesSummaryData;
  accessibleWarehouses: Array<{ id: string; name: string; code: string }>;
  salesReps: Array<{ id: string; name: string }>;
  canFilterSoldBy: boolean;
  canCreateSale: boolean;
  newSaleHref: string;
}

export function SalesRegisterList({
  sales,
  totalCount,
  page,
  pageSize,
  summary,
  accessibleWarehouses,
  salesReps,
  canFilterSoldBy,
  canCreateSale,
  newSaleHref,
}: SalesRegisterListProps) {
  const calendarPreference = useCalendarPreference();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const search = searchParams.get("search") ?? "";
  const filterWarehouse = searchParams.get("warehouseId") ?? "ALL";
  const filterSoldBy = searchParams.get("soldById") ?? "ALL";
  const filterMethod = searchParams.get("method") ?? "ALL";
  const filterStatus = searchParams.get("status") ?? "ALL";
  const filterDate = searchParams.get("date") ?? "";
  const filterDateFrom = searchParams.get("dateFrom") ?? "";
  const filterDateTo = searchParams.get("dateTo") ?? "";
  const sortBy = searchParams.get("sortBy") ?? "soldAt";
  const sortDirection = searchParams.get("sortDirection") ?? "desc";

  const updateFilters = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });
    params.set("page", "1");
    startTransition(() => router.replace(`${pathname}?${params.toString()}`));
  };

  const resetFilters = () => {
    const params = new URLSearchParams(searchParams.toString());
    [
      "search",
      "warehouseId",
      "soldById",
      "method",
      "status",
      "date",
      "dateFrom",
      "dateTo",
      "page",
      "sortBy",
      "sortDirection",
    ].forEach((key) => params.delete(key));
    startTransition(() =>
      router.replace(
        params.size ? `${pathname}?${params.toString()}` : pathname
      )
    );
  };

  const changePage = (nextPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(nextPage));
    startTransition(() => router.replace(`${pathname}?${params.toString()}`));
  };

  const changePageSize = (nextPageSize: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("pageSize", String(nextPageSize));
    params.set("page", "1");
    startTransition(() => router.replace(`${pathname}?${params.toString()}`));
  };

  const changeSort = (field: string) => {
    const direction =
      sortBy === field && sortDirection === "asc" ? "desc" : "asc";
    updateFilters({ sortBy: field, sortDirection: direction });
  };

  const paymentOptions = [
    { value: "CASH", label: "Cash" },
    {
      value: "BANK_TRANSFER",
      label: "All Bank Transfers",
    },
    { value: "CREDIT", label: "Credit" },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard
          label={"Total Sales Revenue"}
          value={`ETB ${summary.totalRevenue}`}
          detail={`${summary.totalCount} ${"Items"}`}
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <SummaryCard
          label={"Cash Collected"}
          value={`ETB ${summary.cashAmount}`}
          detail={"Cash"}
          icon={<Banknote className="h-4 w-4" />}
        />
        <SummaryCard
          label={"Digital Wallets & Bank"}
          value={`ETB ${summary.digitalAmount}`}
          detail={"All Bank Transfers"}
          icon={<Receipt className="h-4 w-4" />}
        />
        <SummaryCard
          label={"Credit Outstanding"}
          value={`ETB ${summary.creditDue}`}
          detail={`${"Total VAT (15%)"}: ETB ${summary.totalVat}`}
          icon={<CreditCard className="h-4 w-4" />}
        />
      </div>

      <TableFilterToolbar
        search={search}
        onSearchChange={(value) =>
          updateFilters({ search: value.trim() || null })
        }
        searchPlaceholder={"Search by invoice number or customer..."}
        isFiltered={Boolean(
          search ||
          filterWarehouse !== "ALL" ||
          filterSoldBy !== "ALL" ||
          filterMethod !== "ALL" ||
          filterStatus !== "ALL" ||
          filterDate ||
          filterDateFrom ||
          filterDateTo
        )}
        resetLabel={"Clear filters"}
        onReset={resetFilters}
        isLoading={isPending}
        actionComponent={
          canCreateSale ? (
            <Link href={newSaleHref} className="w-full sm:w-auto">
              <Button className="h-11 w-full gap-1.5 sm:w-auto">
                <Plus className="h-4 w-4" />
                {"New Sale"}
              </Button>
            </Link>
          ) : undefined
        }
      >
        {accessibleWarehouses.length > 1 && (
          <TableSelectFilter
            label={"Warehouse"}
            value={filterWarehouse}
            options={[
              {
                value: "ALL",
                label: "All Warehouses",
              },
              ...accessibleWarehouses.map((warehouse) => ({
                value: warehouse.id,
                label: `${warehouse.name} (${warehouse.code})`,
              })),
            ]}
            onValueChange={(value) =>
              updateFilters({ warehouseId: value === "ALL" ? null : value })
            }
          />
        )}
        {canFilterSoldBy && salesReps.length > 0 && (
          <TableSelectFilter
            label={"Sold By"}
            value={filterSoldBy}
            options={[
              {
                value: "ALL",
                label: "All Sales Reps",
              },
              ...salesReps.map((rep) => ({ value: rep.id, label: rep.name })),
            ]}
            onValueChange={(value) =>
              updateFilters({ soldById: value === "ALL" ? null : value })
            }
          />
        )}
        <TableSelectFilter
          label={"Payment Method"}
          value={filterMethod}
          options={[
            { value: "ALL", label: "All Payment Methods" },
            ...paymentOptions,
          ]}
          onValueChange={(value) =>
            updateFilters({ method: value === "ALL" ? null : value })
          }
        />
        <TableSelectFilter
          label={"Status"}
          value={filterStatus}
          options={[
            { value: "ALL", label: "All Statuses" },
            { value: "PENDING", label: "Pending" },
            { value: "COMPLETED", label: "Completed" },
            { value: "VOIDED", label: "Cancelled" },
          ]}
          onValueChange={(value) =>
            updateFilters({ status: value === "ALL" ? null : value })
          }
        />
        <DateFilterDropdown
          date={filterDate}
          dateFrom={filterDateFrom}
          dateTo={filterDateTo}
          onChange={updateFilters}
        />
      </TableFilterToolbar>

      {!sales.length ? (
        <section
          aria-label={"Sales History"}
          className="bg-card overflow-hidden rounded-xl border"
        >
          <div className="p-6">
            <TableEmptyState />
          </div>
        </section>
      ) : (
        <>
          <section
            aria-label={"Sales History"}
            className="bg-card hidden overflow-hidden rounded-xl border md:block"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                  <tr>
                    <th className="px-4 py-3">
                      <TableSortHeader
                        field="receiptNo"
                        title={"Receipt Number"}
                        activeField={sortBy}
                        direction={sortDirection === "asc" ? "asc" : "desc"}
                        onSort={changeSort}
                      />
                    </th>
                    <th className="px-4 py-3">
                      <TableSortHeader
                        field="soldAt"
                        title={"Date & Time"}
                        activeField={sortBy}
                        direction={sortDirection === "asc" ? "asc" : "desc"}
                        onSort={changeSort}
                      />
                    </th>
                    <th className="px-4 py-3">{"Customer"}</th>
                    <th className="px-4 py-3">{"Sold By"}</th>
                    <th className="px-4 py-3 text-center">{"Items"}</th>
                    <th className="px-4 py-3">{"Payments"}</th>
                    <th className="px-4 py-3 text-right">
                      <TableSortHeader
                        field="total"
                        title={"Total Amount"}
                        activeField={sortBy}
                        direction={sortDirection === "asc" ? "asc" : "desc"}
                        onSort={changeSort}
                        className="ml-auto"
                      />
                    </th>
                    <th className="px-4 py-3">{"Status"}</th>
                    <th className="px-4 py-3 text-right">
                      {"Actions"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {sales.map((sale) => (
                    <tr key={sale.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-mono font-semibold">
                        <Link
                          href={`/sales/${sale.id}`}
                          className="text-primary hover:underline"
                        >
                          {sale.receiptNo}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        {formatDateOnly(new Date(sale.soldAt), {
                          calendar: calendarPreference,
                          style: "short",
                        })}
                      </td>
                      <td className="px-4 py-3">
                        {sale.customer ? (
                          <Link
                            href={`/customers/${sale.customer.id}`}
                            className="font-medium hover:underline"
                          >
                            {sale.customer.businessName}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Avatar className="size-7 rounded-full">
                            <AvatarImage
                              src={sale.soldBy.image ?? undefined}
                              alt={sale.soldBy.name}
                              className="rounded-full object-cover"
                            />
                            <AvatarFallback className="rounded-full text-xs">
                              {sale.soldBy.name.trim().charAt(0).toUpperCase() ||
                                "S"}
                            </AvatarFallback>
                          </Avatar>
                          <span>{sale.soldBy.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {sale._count.items}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {sale.payments.map((payment) => (
                            <Badge key={payment.id} variant="outline">
                              {payment.method === "BANK_TRANSFER"
                                ? "Bank Transfer"
                                : payment.method === "CREDIT"
                                  ? "Credit"
                                  : "Cash"}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold">
                        ETB{" "}
                        {typeof sale.total === "number"
                          ? sale.total.toFixed(2)
                          : sale.total}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            sale.status === "COMPLETED"
                              ? "secondary"
                              : sale.status === "PENDING"
                                ? "outline"
                                : "destructive"
                          }
                          className={
                            sale.status === "PENDING"
                              ? "border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                              : undefined
                          }
                        >
                          {sale.status === "COMPLETED"
                            ? "Completed"
                            : sale.status === "PENDING"
                              ? "Pending"
                              : "Cancelled"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <TableRowActions>
                          {sale.status === "PENDING" && (
                            <DropdownMenuItem
                              onClick={() => router.push(`/sales/${sale.id}`)}
                            >
                              <CheckCircle2 className="mr-2 h-4 w-4" />
                              <span>Complete Sale</span>
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onClick={() => router.push(`/sales/${sale.id}`)}
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            <span>View</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() =>
                              window.open(
                                `/api/sales/${sale.id}/pdf`,
                                "_blank",
                                "noopener,noreferrer"
                              )
                            }
                          >
                            <Download className="mr-2 h-4 w-4" />
                            <span>Download A4 Invoice</span>
                          </DropdownMenuItem>
                        </TableRowActions>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <div className="space-y-3 md:hidden">
            {sales.map((sale) => {
              const soldAt = new Date(sale.soldAt);
              const hasCredit = !["0", "0.00"].includes(
                String(sale.amountDue)
              );
              return (
                <div
                  key={sale.id}
                  className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                >
                    <Link
                      href={`/sales/${sale.id}`}
                      className="focus-visible:ring-ring min-w-0 flex-1 rounded-md outline-none focus-visible:ring-2"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-primary inline-flex items-center gap-1.5 font-mono text-sm font-bold">
                          <Receipt className="h-4 w-4" />
                          {sale.receiptNo}
                        </span>
                        <Badge
                          variant={
                            sale.status === "COMPLETED"
                              ? "secondary"
                              : sale.status === "PENDING"
                                ? "outline"
                                : "destructive"
                          }
                          className={
                            sale.status === "PENDING"
                              ? "border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                              : undefined
                          }
                        >
                          {sale.status === "COMPLETED"
                            ? "Completed"
                            : sale.status === "PENDING"
                              ? "Pending"
                              : "Cancelled"}
                        </Badge>
                      </div>
                      <div className="text-muted-foreground mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                        <span>
                          {formatDateOnly(soldAt, {
                            calendar: calendarPreference,
                            style: "short",
                          })}
                        </span>
                        <span>{soldAt.toLocaleTimeString()}</span>
                        {sale.customer && (
                          <span className="font-medium text-foreground">
                            {sale.customer.businessName}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1.5">
                          <Avatar className="size-4 rounded-full">
                            <AvatarImage
                              src={sale.soldBy.image ?? undefined}
                              alt={sale.soldBy.name}
                              className="rounded-full object-cover"
                            />
                            <AvatarFallback className="rounded-full text-[9px]">
                              {sale.soldBy.name.trim().charAt(0).toUpperCase() ||
                                "S"}
                            </AvatarFallback>
                          </Avatar>
                          <span>{sale.soldBy.name}</span>
                        </span>
                        <span>
                          {sale._count.items} {"Items"}
                        </span>
                      </div>
                    </Link>

                    <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {sale.payments.map((payment) => (
                          <Badge key={payment.id} variant="outline">
                            {payment.method === "BANK_TRANSFER"
                              ? "All Bank Transfers"
                              : payment.method === "CREDIT"
                                ? "Credit"
                                : "Cash"}
                          </Badge>
                        ))}
                        {hasCredit && (
                          <Badge
                            variant="outline"
                            className="border-primary/20 bg-primary/5 text-primary"
                          >
                            {`Credit: ETB ${String(sale.amountDue)}`}
                          </Badge>
                        )}
                      </div>
                      <span className="font-mono text-base font-bold whitespace-nowrap">
                        ETB{" "}
                        {typeof sale.total === "number"
                          ? sale.total.toFixed(2)
                          : sale.total}
                      </span>
                    </div>

                    <div className="flex gap-2 sm:ml-2">
                      <Link
                        href={`/sales/${sale.id}`}
                        className={buttonVariants({
                          variant: sale.status === "PENDING" ? "default" : "outline",
                          className: "h-11 flex-1 sm:flex-none",
                        })}
                      >
                        {sale.status === "PENDING" ? "Complete Sale" : "View"}
                      </Link>
                      <a
                        href={`/api/sales/${sale.id}/pdf`}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={"Download A4 Invoice"}
                        className={buttonVariants({
                          variant: "outline",
                          className: "h-11 flex-1 sm:flex-none",
                        })}
                      >
                        <Download className="h-4 w-4 sm:mr-2" />
                        {"Download A4 Invoice"}
                      </a>
                    </div>
                  </div>
                );
              })}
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

function SummaryCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
}) {
  return (
    <article className="bg-card rounded-xl border p-3.5">
      <div className="text-muted-foreground flex items-center justify-between gap-2 text-xs font-medium">
        <span>{label}</span>
        <span className="bg-primary/10 text-primary flex h-8 w-8 items-center justify-center rounded-lg">
          {icon}
        </span>
      </div>
      <p className="mt-2 truncate font-mono text-lg font-bold">{value}</p>
      <p className="text-muted-foreground mt-1 truncate text-xs">{detail}</p>
    </article>
  );
}
