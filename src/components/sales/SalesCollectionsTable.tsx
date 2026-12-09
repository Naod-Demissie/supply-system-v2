"use client";

import { useMemo, useState } from "react";
import { FileText } from "lucide-react";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { formatETB } from "@/lib/money";

interface CollectionRow {
  id: string;
  number: string;
  receivedAt: string;
  customer: { businessName: string; code: string };
  method: string;
  receivedBy: { name: string };
  amount: string;
}

type SortField =
  "number" | "receivedAt" | "customer" | "method" | "receivedBy" | "amount";

function amountInCents(value: string) {
  const negative = value.startsWith("-");
  const [whole = "0", fraction = ""] = value.replace(/^-/, "").split(".");
  const amount =
    BigInt(whole || "0") * BigInt(100) +
    BigInt(fraction.padEnd(2, "0").slice(0, 2) || "0");
  return negative ? -amount : amount;
}

export function SalesCollectionsTable({ rows }: { rows: CollectionRow[] }) {
  const locale = "en" as "en" | "am";
  const calendarPreference = useCalendarPreference();
  const [sortBy, setSortBy] = useState<SortField>("receivedAt");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const sortedRows = useMemo(
    () =>
      [...rows].sort((a, b) => {
        let comparison = 0;
        if (sortBy === "amount") {
          const amountA = amountInCents(a.amount);
          const amountB = amountInCents(b.amount);
          comparison = amountA < amountB ? -1 : amountA > amountB ? 1 : 0;
        } else {
          const valueA =
            sortBy === "customer"
              ? a.customer.businessName
              : sortBy === "receivedBy"
                ? a.receivedBy.name
                : a[sortBy];
          const valueB =
            sortBy === "customer"
              ? b.customer.businessName
              : sortBy === "receivedBy"
                ? b.receivedBy.name
                : b[sortBy];
          comparison = String(valueA).localeCompare(String(valueB));
        }
        return sortDirection === "asc" ? comparison : -comparison;
      }),
    [rows, sortBy, sortDirection]
  );

  const changeSort = (field: string) => {
    if (!isSortField(field)) return;
    if (sortBy === field) {
      setSortDirection((direction) => (direction === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDirection("asc");
    }
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = sortedRows.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const dateLabel = (value: string) =>
    formatDateOnly(new Date(value), {
      calendar: calendarPreference,
      locale,
      style: "short",
    });

  if (rows.length === 0) {
    return <TableEmptyState title={"No collections recorded yet."} />;
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3 md:hidden">
        {pageRows.map((row) => (
          <div key={row.id} className="bg-card space-y-3 rounded-lg border p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium">{row.number}</p>
                <p className="text-muted-foreground mt-1 text-xs">
                  {dateLabel(row.receivedAt)}
                </p>
              </div>
              <Badge variant="outline">{row.method.replace(/_/g, " ")}</Badge>
            </div>
            <dl className="grid grid-cols-2 gap-3 border-t pt-2 text-sm">
              <div>
                <dt className="text-muted-foreground text-xs">
                  {"Customer"}
                </dt>
                <dd className="font-medium">
                  {row.customer.businessName} ({row.customer.code})
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground text-xs">{"Sold By"}</dt>
                <dd className="font-medium">{row.receivedBy.name}</dd>
              </div>
              <div className="col-span-2 flex items-center justify-between">
                <dt className="text-muted-foreground text-xs">{"Total Amount"}</dt>
                <dd className="font-semibold">
                  {formatETB(row.amount, locale)}
                </dd>
              </div>
            </dl>
            <a
              href={`/api/customers/payments/${row.id}/pdf`}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants({
                variant: "outline",
                className: "w-full",
              })}
            >
              <FileText className="mr-1 h-4 w-4" />
              {"Receipt"}
            </a>
          </div>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-lg border md:block">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
            <tr>
              <th className="px-4 py-3">
                <TableSortHeader
                  field="number"
                  title={"Receipt Number"}
                  activeField={sortBy}
                  direction={sortDirection}
                  onSort={changeSort}
                />
              </th>
              <th className="px-4 py-3">
                <TableSortHeader
                  field="receivedAt"
                  title={"Date"}
                  activeField={sortBy}
                  direction={sortDirection}
                  onSort={changeSort}
                />
              </th>
              <th className="px-4 py-3">
                <TableSortHeader
                  field="customer"
                  title={"Customer"}
                  activeField={sortBy}
                  direction={sortDirection}
                  onSort={changeSort}
                />
              </th>
              <th className="px-4 py-3">
                <TableSortHeader
                  field="method"
                  title={"Payment Method"}
                  activeField={sortBy}
                  direction={sortDirection}
                  onSort={changeSort}
                />
              </th>
              <th className="px-4 py-3">
                <TableSortHeader
                  field="receivedBy"
                  title={"Sold By"}
                  activeField={sortBy}
                  direction={sortDirection}
                  onSort={changeSort}
                />
              </th>
              <th className="px-4 py-3 text-right">
                <TableSortHeader
                  field="amount"
                  title={"Total Amount"}
                  activeField={sortBy}
                  direction={sortDirection}
                  onSort={changeSort}
                  className="ml-auto"
                />
              </th>
              <th className="px-4 py-3 text-right">{"Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {pageRows.map((row) => (
              <tr key={row.id} className="hover:bg-muted/30">
                <td className="px-4 py-3 font-medium">{row.number}</td>
                <td className="px-4 py-3">{dateLabel(row.receivedAt)}</td>
                <td className="px-4 py-3">
                  {row.customer.businessName} ({row.customer.code})
                </td>
                <td className="px-4 py-3">
                  <Badge variant="outline">
                    {row.method.replace(/_/g, " ")}
                  </Badge>
                </td>
                <td className="px-4 py-3">{row.receivedBy.name}</td>
                <td className="px-4 py-3 text-right font-semibold">
                  {formatETB(row.amount, locale)}
                </td>
                <td className="px-4 py-3 text-right">
                  <a
                    href={`/api/customers/payments/${row.id}/pdf`}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                    })}
                  >
                    <FileText className="mr-1 h-4 w-4" />
                    {"Receipt"}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <TablePagination
        page={currentPage}
        pageSize={pageSize}
        totalCount={sortedRows.length}
        onPageChange={setPage}
        onPageSizeChange={(nextPageSize) => {
          setPageSize(nextPageSize);
          setPage(1);
        }}
      />
    </div>
  );
}

function isSortField(value: string): value is SortField {
  return [
    "number",
    "receivedAt",
    "customer",
    "method",
    "receivedBy",
    "amount",
  ].includes(value);
}
