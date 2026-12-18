"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, Eye, PackagePlus, RotateCcw, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DateRangePicker,
  type DateRangePickerValue,
} from "@/components/shared/DateRangePicker";
import { InventoryNavTabs } from "@/components/inventory/InventoryNavTabs";
import { InventoryTabHeader } from "@/components/inventory/InventoryTabHeader";
import {
  InventorySummaryCards,
  type InventorySummaryData,
} from "@/components/inventory/InventorySummaryCards";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { StaffAvatar } from "@/components/shared/StaffAvatar";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  acknowledgeStockReturnAction,
  rejectStockRequestAction,
} from "@/features/field-workflow/actions";
import { formatNumber } from "@/lib/money";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { aggregateProductQuantities } from "@/features/field-workflow/stock-display-utils";

interface IssueRow {
  id: string;
  number: string;
  status: string;
  purpose?: string;
  createdAt: string;
  salesOrder?: { id: string; number: string } | null;
  warehouse: { id: string; name: string; code: string };
  vanWarehouse: { id: string; name: string; code: string };
  salesUser: { id: string; name: string; photoUrl?: string | null };
  items: Array<{
    id: string;
    quantity: number;
    product: { id: string; name: string; baseUnitName: string };
  }>;
}

interface RequestRow {
  id: string;
  number: string;
  status: string;
  createdAt: string;
  salesUser: { id: string; name: string; photoUrl?: string | null };
  items: Array<{
    quantity: number;
    product: { id: string; name: string };
    productUnit: { id: string; name: string };
  }>;
}

interface ReturnRow {
  id: string;
  number: string;
  status: string;
  submittedAt: string;
  vanWarehouse: { id: string; name: string; code: string };
  warehouse: { id: string; name: string; code: string };
  salesUser: { id: string; name: string; photoUrl?: string | null };
  items: Array<{
    id: string;
    declaredQty: number;
    product: { id: string; name: string; baseUnitName: string };
  }>;
}

interface IssuesReturnsClientProps {
  issues: IssueRow[];
  requests: RequestRow[];
  returns: ReturnRow[];
  summary: InventorySummaryData | null;
  isCashier: boolean;
  canCreateIssue: boolean;
  canCreateRequest: boolean;
  canManageRequests: boolean;
  canCreateReturn: boolean;
  newIssueHref: string;
  newRequestHref: string;
  newReturnHref: string;
  canCountReturns: boolean;
  canAcknowledgeReturns: boolean;
  initialTab: "issues" | "returns";
  salesReps?: Array<{ id: string; name: string }>;
  initialSalesRepId?: string;
  initialDateRange: DateRangePickerValue;
}

export function IssuesReturnsClient({
  issues,
  requests,
  returns,
  summary,
  isCashier,
  canCreateIssue,
  canCreateRequest,
  canManageRequests,
  canCreateReturn,
  newIssueHref,
  newRequestHref,
  newReturnHref,
  canCountReturns,
  canAcknowledgeReturns,
  initialTab,
  salesReps = [],
  initialSalesRepId = "",
  initialDateRange,
}: IssuesReturnsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const calendarPreference = useCalendarPreference();
  const [dateRange, setDateRange] = useState(initialDateRange);
  const [selectedSalesRepId, setSelectedSalesRepId] = useState(initialSalesRepId);
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") ?? "");
  const [statusFilter, setStatusFilter] = useState(
    searchParams.get("status") ?? "ALL"
  );
  const [isAcknowledging, startAcknowledgement] = useTransition();
  const [isRejecting, setIsRejecting] = useState(false);
  const [requestToReject, setRequestToReject] = useState<RequestRow | null>(
    null
  );

  const basePath =
    initialTab === "returns" ? "/inventory/returns" : "/inventory/issues";

  const sortBy = searchParams.get("sortBy") ?? "date";
  const sortDirection =
    searchParams.get("sortDirection") === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const pageSize = Math.max(1, Number(searchParams.get("pageSize")) || 20);

  const updateQuery = (updates: Record<string, string | undefined>) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("tab");
    for (const [key, value] of Object.entries(updates)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    const query = params.toString();
    router.replace(`${basePath}${query ? `?${query}` : ""}`);
  };

  const changeSort = (field: string) => {
    const direction =
      sortBy === field && sortDirection === "asc" ? "desc" : "asc";
    updateQuery({ sortBy: field, sortDirection: direction, page: "1" });
  };

  const changePage = (nextPage: number) => {
    updateQuery({ page: String(nextPage) });
  };

  const changePageSize = (nextPageSize: number) => {
    updateQuery({ pageSize: String(nextPageSize), page: "1" });
  };

  const handleDateRangeChange = (value?: DateRangePickerValue) => {
    setDateRange(value ?? {});
    updateQuery({
      from: value?.from,
      to: value?.to,
      page: "1",
    });
  };

  const handleSalesRepChange = (value: string) => {
    const nextValue = value === "ALL" ? "" : value;
    setSelectedSalesRepId(nextValue);
    updateQuery({
      salesRep: nextValue || undefined,
      page: "1",
    });
  };

  const handleClearFilters = () => {
    setDateRange({});
    setSelectedSalesRepId("");
    setSearchQuery("");
    setStatusFilter("ALL");
    updateQuery({
      from: undefined,
      to: undefined,
      salesRep: undefined,
      q: undefined,
      status: undefined,
      page: "1",
    });
  };

  const issueStatusOptions = [
    { value: "ALL", label: "All statuses" },
    { value: "DRAFT", label: "Draft" },
    { value: "PENDING_APPROVAL", label: "Pending Approval" },
    { value: "RECEIVED", label: "Received" },
    { value: "DISCREPANCY", label: "Discrepancy" },
    { value: "RESOLVED", label: "Resolved" },
    { value: "CANCELLED", label: "Cancelled" },
  ];

  const returnStatusOptions = [
    { value: "ALL", label: "All statuses" },
    { value: "DRAFT", label: "Draft" },
    { value: "SUBMITTED", label: "Submitted" },
    { value: "COUNTED", label: "Counted" },
    { value: "DISCREPANCY", label: "Discrepancy" },
    { value: "COMPLETED", label: "Completed" },
    { value: "CANCELLED", label: "Cancelled" },
  ];

  const statusOptions =
    initialTab === "returns" ? returnStatusOptions : issueStatusOptions;

  const renderDateFilter = () => (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative w-full sm:w-64">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input
          value={searchQuery}
          onChange={(e) => {
            const val = e.target.value;
            setSearchQuery(val);
            updateQuery({ q: val.trim() || undefined, page: "1" });
          }}
          placeholder={
            initialTab === "returns"
              ? "Search return # or product..."
              : "Search issue #, rep, or product..."
          }
          className="pl-9"
        />
      </div>
      <DateRangePicker
        value={dateRange}
        onChange={handleDateRangeChange}
        ariaLabel={"Filter by date"}
        placeholder={"Filter by date"}
        className="w-full sm:w-72"
      />
      <Select
        value={statusFilter}
        onValueChange={(value) => {
          const nextStatus = value ?? "ALL";
          setStatusFilter(nextStatus);
          updateQuery({
            status: nextStatus === "ALL" ? undefined : nextStatus,
            page: "1",
          });
        }}
      >
        <SelectTrigger
          aria-label="Filter by status"
          className="w-full sm:w-44"
        >
          <SelectValue placeholder="All statuses">
            {statusOptions.find((o) => o.value === statusFilter)?.label ??
              "All statuses"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {statusOptions.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {!isCashier && salesReps.length > 0 && (
        <Select
          value={selectedSalesRepId || "ALL"}
          onValueChange={(value) => handleSalesRepChange(value ?? "ALL")}
        >
          <SelectTrigger
            aria-label="Filter by sales rep"
            className="w-full sm:w-52"
          >
            <SelectValue placeholder="All sales reps">
              {selectedSalesRepId
                ? (salesReps.find((rep) => rep.id === selectedSalesRepId)?.name ??
                  "All sales reps")
                : "All sales reps"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All sales reps</SelectItem>
            {salesReps.map((rep) => (
              <SelectItem key={rep.id} value={rep.id}>
                {rep.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {(dateRange.from ||
        dateRange.to ||
        selectedSalesRepId ||
        searchQuery.trim() ||
        statusFilter !== "ALL") && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="w-full sm:w-auto"
          onClick={handleClearFilters}
        >
          {"Clear filters"}
        </Button>
      )}
    </div>
  );

  const acknowledgeReturn = (returnId: string) => {
    startAcknowledgement(async () => {
      const result = await acknowledgeStockReturnAction({ returnId });
      if (result?.serverError) {
        toast.error(result.serverError);
      } else if (result?.data?.success) {
        toast.success("Return acknowledged and completed.");
        router.refresh();
      } else {
        toast.error("Could not acknowledge the return.");
      }
    });
  };

  const rejectRequest = async () => {
    if (!requestToReject) return;
    setIsRejecting(true);
    try {
      const result = await rejectStockRequestAction({
        requestId: requestToReject.id,
      });
      if (result?.serverError) {
        toast.error(result.serverError);
      } else if (result?.data?.success) {
        toast.success("Stock request rejected");
        setRequestToReject(null);
        router.refresh();
      } else {
        toast.error("Could not reject the stock request.");
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not reject the stock request."
      );
    } finally {
      setIsRejecting(false);
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "DRAFT":
        return "Draft";
      case "PENDING_APPROVAL":
        return "Pending Approval";
      case "RECEIVED":
        return "Received";
      case "DISCREPANCY":
        return "Discrepancy";
      case "RESOLVED":
        return "Resolved";
      case "CANCELLED":
        return "Cancelled";
      case "SUBMITTED":
        return "Submitted";
      case "COUNTED":
        return "Counted";
      case "COMPLETED":
        return "Completed";
      default:
        return status;
    }
  };

  const getRequestStatusLabel = (status: string) => {
    switch (status) {
      case "PENDING":
        return "Pending";
      case "CONVERTED":
        return "Issued";
      case "REJECTED":
        return "Rejected";
      default:
        return status;
    }
  };

  const issueTableRows = [
    ...requests.map((request) => ({
      type: "request" as const,
      id: request.id,
      createdAt: request.createdAt,
      request,
    })),
    ...issues.map((issue) => ({
      type: "issue" as const,
      id: issue.id,
      createdAt: issue.createdAt,
      issue,
    })),
  ].sort((a, b) => {
    const getField = (row: typeof a) => {
      if (sortBy === "number") {
        return row.type === "request" ? row.request.number : row.issue.number;
      }
      if (sortBy === "salesRep") {
        return row.type === "request"
          ? row.request.salesUser.name
          : row.issue.salesUser.name;
      }
      if (sortBy === "status") {
        return row.type === "request" ? row.request.status : row.issue.status;
      }
      return row.createdAt;
    };
    const cmp = getField(a).localeCompare(getField(b));
    return sortDirection === "asc" ? cmp : -cmp;
  });

  const sortedReturns = [...returns].sort((a, b) => {
    const getField = (row: ReturnRow) => {
      if (sortBy === "number") return row.number;
      if (sortBy === "salesRep") return row.salesUser.name;
      if (sortBy === "status") return row.status;
      return row.submittedAt;
    };
    const cmp = getField(a).localeCompare(getField(b));
    return sortDirection === "asc" ? cmp : -cmp;
  });

  const paginatedIssues = issueTableRows.slice(
    (page - 1) * pageSize,
    page * pageSize
  );
  const paginatedReturns = sortedReturns.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  return (
    <div className="space-y-6">
      <InventoryTabHeader tabKey={initialTab} />
      {summary && <InventorySummaryCards {...summary} isCashier={isCashier} />}
      <InventoryNavTabs />

      {initialTab === "issues" ? (
        <div className="space-y-4">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {renderDateFilter()}
            <div className="flex flex-col gap-2 sm:flex-row">
              {canCreateRequest && (
                <Link
                  href={newRequestHref}
                  className={buttonVariants({
                    variant: canCreateIssue ? "outline" : "default",
                    className: "w-full sm:w-auto",
                  })}
                >
                  <PackagePlus className="mr-2 h-4 w-4" />
                  {"Request Stock"}
                </Link>
              )}
              {canCreateIssue && (
                <Link
                  href={newIssueHref}
                  className={buttonVariants({
                    className: "w-full sm:w-auto",
                  })}
                >
                  <PackagePlus className="mr-2 h-4 w-4" />
                  {"New Issue"}
                </Link>
              )}
            </div>
          </div>
          {issueTableRows.length === 0 ? (
            <section className="bg-card overflow-hidden rounded-xl border">
              <div className="p-6">
                <TableEmptyState title={"No stock issues found for this date range."} />
              </div>
            </section>
          ) : (
            <>
              <section className="bg-card hidden overflow-hidden rounded-xl border md:block">
                <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                    <tr>
                      <th className="px-4 py-3">
                        <TableSortHeader
                          field="number"
                          title={"Issue #"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="px-4 py-3">
                        <TableSortHeader
                          field="salesRep"
                          title={"Van / Sales Rep"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="px-4 py-3">{"Products"}</th>
                      <th className="px-4 py-3">
                        <TableSortHeader
                          field="date"
                          title={"Created"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="px-4 py-3">
                        <TableSortHeader
                          field="status"
                          title={"Status"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="px-4 py-3 text-right">{"Action"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {paginatedIssues.map((row) =>
                      row.type === "request" ? (
                        <tr
                          key={`request-${row.id}`}
                          className="hover:bg-muted/30"
                        >
                          <td className="px-4 py-3 font-mono font-semibold">
                            {row.request.number}
                          </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <StaffAvatar
                                  name={row.request.salesUser.name}
                                  photoUrl={row.request.salesUser.photoUrl}
                                  size="sm"
                                />
                                <span>{row.request.salesUser.name}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="space-y-1">
                                {row.request.items.slice(0, 3).map((item, index) => (
                                  <div key={`${item.product.id}-${index}`}>
                                    <span className="font-medium">
                                      {item.product.name}
                                    </span>{" "}
                                    <span className="text-muted-foreground">
                                      {formatNumber(item.quantity)}{" "}
                                      {item.productUnit.name}
                                    </span>
                                  </div>
                                ))}
                                {row.request.items.length > 3 && (
                                  <div className="text-muted-foreground text-xs font-medium">
                                    +{row.request.items.length - 3} more
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {formatDateOnly(row.request.createdAt, {
                                calendar: calendarPreference,
                                style: "short",
                              })}
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant="outline">
                                {getRequestStatusLabel(row.request.status)}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-right">
                              {canManageRequests &&
                                row.request.status === "PENDING" && (
                                  <div className="flex justify-end gap-2">
                                    <Link
                                      href={`${newIssueHref}?requestId=${encodeURIComponent(row.request.id)}`}
                                      className={buttonVariants({
                                        size: "sm",
                                        variant: "outline",
                                      })}
                                    >
                                      {"Issue Request"}
                                    </Link>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="destructive"
                                      onClick={() =>
                                        setRequestToReject(row.request)
                                      }
                                    >
                                      {"Reject"}
                                    </Button>
                                  </div>
                                )}
                            </td>
                          </tr>
                        ) : (
                          <tr
                            key={`issue-${row.id}`}
                            className="hover:bg-muted/30"
                          >
                            <td className="px-4 py-3 font-mono font-semibold">
                              <div className="flex flex-col gap-1">
                                <Link
                                  href={`/inventory/issues/${row.issue.id}`}
                                  className="text-primary hover:underline"
                                >
                                  {row.issue.number}
                                </Link>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <StaffAvatar
                                  name={row.issue.salesUser.name}
                                  photoUrl={row.issue.salesUser.photoUrl}
                                  size="sm"
                                />
                                <span>
                                  {row.issue.salesUser.name} (
                                  {row.issue.vanWarehouse.code})
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="space-y-1">
                                {(() => {
                                  const agg = aggregateProductQuantities(
                                    row.issue.items,
                                    (item) => item.quantity
                                  );
                                  return (
                                    <>
                                      {agg.slice(0, 3).map(({ product, quantity }) => (
                                        <div key={product.id}>
                                          <span className="font-medium">
                                            {product.name}
                                          </span>{" "}
                                          <span className="text-muted-foreground">
                                            {formatNumber(quantity)}{" "}
                                            {product.baseUnitName}
                                          </span>
                                        </div>
                                      ))}
                                      {agg.length > 3 && (
                                        <div className="text-muted-foreground text-xs font-medium">
                                          +{agg.length - 3} more
                                        </div>
                                      )}
                                    </>
                                  );
                                })()}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {formatDateOnly(row.issue.createdAt, {
                                calendar: calendarPreference,
                                style: "short",
                              })}
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant="outline">
                                {getStatusLabel(row.issue.status)}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Link
                                href={`/inventory/issues/${row.issue.id}`}
                                className={buttonVariants({
                                  size: "sm",
                                  variant: "outline",
                                })}
                              >
                                <Eye className="mr-1.5 h-4 w-4" />
                                {"View"}
                              </Link>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
              </div>
              </section>
              <div className="space-y-3 md:hidden">
                {paginatedIssues.map((row) =>
                  row.type === "request" ? (
                    <div
                      key={`request-mobile-${row.id}`}
                      className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-bold">
                          {row.request.number}
                        </span>
                        <Badge variant="outline">
                          {getRequestStatusLabel(row.request.status)}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 font-medium">
                          <StaffAvatar
                            name={row.request.salesUser.name}
                            photoUrl={row.request.salesUser.photoUrl}
                            size="sm"
                          />
                          <span>{row.request.salesUser.name}</span>
                        </div>
                        <span className="text-muted-foreground">
                          {formatDateOnly(row.request.createdAt, {
                            calendar: calendarPreference,
                            style: "short",
                          })}
                        </span>
                      </div>
                      <div className="space-y-1 border-t pt-2 text-xs">
                        {row.request.items.slice(0, 3).map((item, index) => (
                          <div
                            key={`${item.product.id}-${index}`}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="font-medium">{item.product.name}</span>
                            <span className="text-muted-foreground font-mono">
                              {formatNumber(item.quantity)} {item.productUnit.name}
                            </span>
                          </div>
                        ))}
                        {row.request.items.length > 3 && (
                          <div className="text-muted-foreground text-xs font-medium">
                            +{row.request.items.length - 3} more
                          </div>
                        )}
                      </div>
                      {canManageRequests && row.request.status === "PENDING" && (
                        <div className="flex gap-2 border-t pt-2">
                          <Link
                            href={`${newIssueHref}?requestId=${encodeURIComponent(row.request.id)}`}
                            className={buttonVariants({
                              size: "sm",
                              variant: "outline",
                              className: "flex-1",
                            })}
                          >
                            {"Issue Request"}
                          </Link>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            className="flex-1"
                            onClick={() => setRequestToReject(row.request)}
                          >
                            {"Reject"}
                          </Button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div
                      key={`issue-mobile-${row.id}`}
                      className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/inventory/issues/${row.issue.id}`}
                            className="text-primary font-mono text-sm font-bold hover:underline"
                          >
                            {row.issue.number}
                          </Link>
                        </div>
                        <Badge variant="outline">
                          {getStatusLabel(row.issue.status)}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 font-medium">
                          <StaffAvatar
                            name={row.issue.salesUser.name}
                            photoUrl={row.issue.salesUser.photoUrl}
                            size="sm"
                          />
                          <span>
                            {row.issue.salesUser.name} ({row.issue.vanWarehouse.code})
                          </span>
                        </div>
                        <span className="text-muted-foreground">
                          {formatDateOnly(row.issue.createdAt, {
                            calendar: calendarPreference,
                            style: "short",
                          })}
                        </span>
                      </div>
                      <div className="space-y-1 border-t pt-2 text-xs">
                        {(() => {
                          const agg = aggregateProductQuantities(
                            row.issue.items,
                            (item) => item.quantity
                          );
                          return (
                            <>
                              {agg.slice(0, 3).map(({ product, quantity }) => (
                                <div
                                  key={product.id}
                                  className="flex items-center justify-between gap-2"
                                >
                                  <span className="font-medium">{product.name}</span>
                                  <span className="text-muted-foreground font-mono">
                                    {formatNumber(quantity)} {product.baseUnitName}
                                  </span>
                                </div>
                              ))}
                              {agg.length > 3 && (
                                <div className="text-muted-foreground text-xs font-medium">
                                  +{agg.length - 3} more
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                      <div className="flex border-t pt-2">
                        <Link
                          href={`/inventory/issues/${row.issue.id}`}
                          className={buttonVariants({
                            size: "sm",
                            variant: "outline",
                            className: "w-full",
                          })}
                        >
                          <Eye className="mr-1.5 h-4 w-4" />
                          {"View"}
                        </Link>
                      </div>
                    </div>
                  )
                )}
              </div>
            </>
          )}
          <TablePagination
            page={page}
            pageSize={pageSize}
            totalCount={issueTableRows.length}
            onPageChange={changePage}
            onPageSizeChange={changePageSize}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {renderDateFilter()}
            {canCreateReturn && (
              <Link
                href={newReturnHref}
                className={buttonVariants({ className: "w-full sm:w-auto" })}
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                {"New Return"}
              </Link>
            )}
          </div>
          {sortedReturns.length === 0 ? (
            <section className="bg-card overflow-hidden rounded-xl border">
              <div className="p-6">
                <TableEmptyState title={"No stock returns found for this date range."} />
              </div>
            </section>
          ) : (
            <>
              <section className="bg-card hidden overflow-hidden rounded-xl border md:block">
                <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                    <tr>
                      <th className="px-4 py-3">
                        <TableSortHeader
                          field="number"
                          title={"Return #"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="px-4 py-3">
                        <TableSortHeader
                          field="salesRep"
                          title={"Sales Rep"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="px-4 py-3">{"Products"}</th>
                      <th className="px-4 py-3">
                        <TableSortHeader
                          field="date"
                          title={"Submitted"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="px-4 py-3">
                        <TableSortHeader
                          field="status"
                          title={"Status"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="px-4 py-3 text-right">{"Action"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {paginatedReturns.map((stockReturn) => (
                      <tr key={stockReturn.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 font-mono font-semibold">
                          <Link
                            href={`/inventory/returns/${stockReturn.id}`}
                            className="text-primary hover:underline"
                          >
                            {stockReturn.number}
                          </Link>
                        </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <StaffAvatar
                                name={stockReturn.salesUser.name}
                                photoUrl={stockReturn.salesUser.photoUrl}
                                size="sm"
                              />
                              <span>
                                {stockReturn.salesUser.name} (
                                {stockReturn.vanWarehouse.code})
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="space-y-1">
                              {(() => {
                                const agg = aggregateProductQuantities(
                                  stockReturn.items,
                                  (item) => item.declaredQty
                                );
                                return (
                                  <>
                                    {agg.slice(0, 3).map(({ product, quantity }) => (
                                      <div key={product.id}>
                                        <span className="font-medium">
                                          {product.name}
                                        </span>{" "}
                                        <span className="text-muted-foreground">
                                          {formatNumber(quantity)}{" "}
                                          {product.baseUnitName}
                                        </span>
                                      </div>
                                    ))}
                                    {agg.length > 3 && (
                                      <div className="text-muted-foreground text-xs font-medium">
                                        +{agg.length - 3} more
                                      </div>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {formatDateOnly(stockReturn.submittedAt, {
                              calendar: calendarPreference,
                              style: "short",
                            })}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="outline">
                              {getStatusLabel(stockReturn.status)}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {canCountReturns ? (
                              <Link
                                href={`/inventory/returns/${stockReturn.id}`}
                                className={buttonVariants({
                                  size: "sm",
                                  variant: "outline",
                                })}
                              >
                                {stockReturn.status === "SUBMITTED" ? (
                                  <RotateCcw className="mr-1.5 h-4 w-4" />
                                ) : (
                                  <ArrowUpRight className="mr-1.5 h-4 w-4" />
                                )}
                                {stockReturn.status === "SUBMITTED"
                                  ? "Approve Return"
                                  : "View"}
                              </Link>
                            ) : canAcknowledgeReturns &&
                              (stockReturn.status === "DISCREPANCY" ||
                                stockReturn.status === "COUNTED") ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isAcknowledging}
                                onClick={() =>
                                  acknowledgeReturn(stockReturn.id)
                                }
                              >
                                {"Acknowledge Return"}
                              </Button>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              </section>
              <div className="space-y-3 md:hidden">
                {paginatedReturns.map((stockReturn) => {
                  const agg = aggregateProductQuantities(
                    stockReturn.items,
                    (item) => item.declaredQty
                  );
                  return (
                    <div
                      key={`return-mobile-${stockReturn.id}`}
                      className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/inventory/returns/${stockReturn.id}`}
                          className="text-primary font-mono text-sm font-bold hover:underline"
                        >
                          {stockReturn.number}
                        </Link>
                        <Badge variant="outline">
                          {getStatusLabel(stockReturn.status)}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 font-medium">
                          <StaffAvatar
                            name={stockReturn.salesUser.name}
                            photoUrl={stockReturn.salesUser.photoUrl}
                            size="sm"
                          />
                          <span>
                            {stockReturn.salesUser.name} ({stockReturn.vanWarehouse.code})
                          </span>
                        </div>
                        <span className="text-muted-foreground">
                          {formatDateOnly(stockReturn.submittedAt, {
                            calendar: calendarPreference,
                            style: "short",
                          })}
                        </span>
                      </div>
                      <div className="space-y-1 border-t pt-2 text-xs">
                        {agg.slice(0, 3).map(({ product, quantity }) => (
                          <div
                            key={product.id}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="font-medium">{product.name}</span>
                            <span className="text-muted-foreground font-mono">
                              {formatNumber(quantity)} {product.baseUnitName}
                            </span>
                          </div>
                        ))}
                        {agg.length > 3 && (
                          <div className="text-muted-foreground text-xs font-medium">
                            +{agg.length - 3} more
                          </div>
                        )}
                      </div>
                      {(canCountReturns ||
                        (canAcknowledgeReturns &&
                          (stockReturn.status === "DISCREPANCY" ||
                            stockReturn.status === "COUNTED"))) && (
                        <div className="flex border-t pt-2">
                          {canCountReturns ? (
                            <Link
                              href={`/inventory/returns/${stockReturn.id}`}
                              className={buttonVariants({
                                size: "sm",
                                variant: "outline",
                                className: "w-full",
                              })}
                            >
                              {stockReturn.status === "SUBMITTED" ? (
                                <RotateCcw className="mr-1.5 h-4 w-4" />
                              ) : (
                                <ArrowUpRight className="mr-1.5 h-4 w-4" />
                              )}
                              {stockReturn.status === "SUBMITTED"
                                ? "Approve Return"
                                : "View"}
                            </Link>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="w-full"
                              disabled={isAcknowledging}
                              onClick={() => acknowledgeReturn(stockReturn.id)}
                            >
                              {"Acknowledge Return"}
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
          <TablePagination
            page={page}
            pageSize={pageSize}
            totalCount={sortedReturns.length}
            onPageChange={changePage}
            onPageSizeChange={changePageSize}
          />
        </div>
      )}
      <ConfirmDialog
        open={requestToReject !== null}
        onOpenChange={(open) => {
          if (!open && !isRejecting) setRequestToReject(null);
        }}
        title={"Reject Stock Request"}
        description={
          requestToReject
            ? `Reject stock request ${requestToReject.number}? The sales rep will see its rejected status.`
            : undefined
        }
        confirmText={"Reject"}
        cancelText={"Cancel"}
        onConfirm={rejectRequest}
        isLoading={isRejecting}
      />
    </div>
  );
}
