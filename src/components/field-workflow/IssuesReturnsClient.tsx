"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, Eye, PackagePlus, RotateCcw } from "lucide-react";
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
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { StaffAvatar } from "@/components/shared/StaffAvatar";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
  createdAt: string;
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
  initialDateRange,
}: IssuesReturnsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const calendarPreference = useCalendarPreference();
  const [dateRange, setDateRange] = useState(initialDateRange);
  const [isAcknowledging, startAcknowledgement] = useTransition();
  const [isRejecting, setIsRejecting] = useState(false);
  const [requestToReject, setRequestToReject] = useState<RequestRow | null>(
    null
  );

  const basePath =
    initialTab === "returns" ? "/inventory/returns" : "/inventory/issues";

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

  const handleDateRangeChange = (value?: DateRangePickerValue) => {
    setDateRange(value ?? {});
    updateQuery({
      from: value?.from,
      to: value?.to,
    });
  };

  const renderDateFilter = () => (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <DateRangePicker
        value={dateRange}
        onChange={handleDateRangeChange}
        ariaLabel={"Filter by date"}
        placeholder={"Filter by date"}
        className="w-full sm:w-80"
      />
      {(dateRange.from || dateRange.to) && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="w-full sm:w-auto"
          onClick={() => handleDateRangeChange(undefined)}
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
      case "PENDING_RECEIPT":
        return "Pending Receipt";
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
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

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
          <div className="bg-card overflow-hidden rounded-lg border shadow-xs">
            {issueTableRows.length === 0 ? (
              <TableEmptyState title={"No stock issues found for this date range."} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                    <tr>
                      <th className="px-4 py-3">{"Issue #"}</th>
                      <th className="px-4 py-3">{"Van / Sales Rep"}</th>
                      <th className="px-4 py-3">{"Products"}</th>
                      <th className="px-4 py-3">{"Created"}</th>
                      <th className="px-4 py-3">{"Status"}</th>
                      <th className="px-4 py-3 text-right">{"Action"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {issueTableRows.map((row) =>
                      row.type === "request" ? (
                        <tr
                          key={`request-${row.id}`}
                          className="hover:bg-muted/20"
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
                                {row.request.items.map((item, index) => (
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
                            className="hover:bg-muted/20"
                          >
                            <td className="px-4 py-3 font-mono font-semibold">
                              <Link
                                href={`/inventory/issues/${row.issue.id}`}
                                className="text-primary hover:underline"
                              >
                                {row.issue.number}
                              </Link>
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
                                {aggregateProductQuantities(
                                  row.issue.items,
                                  (item) => item.quantity
                                ).map(({ product, quantity }) => (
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
            )}
          </div>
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
          <div className="bg-card overflow-hidden rounded-lg border shadow-xs">
            {returns.length === 0 ? (
              <TableEmptyState title={"No stock returns found for this date range."} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="bg-muted/40 text-muted-foreground border-b text-xs font-semibold uppercase">
                    <tr>
                      <th className="px-4 py-3 text-left">{"Return #"}</th>
                      <th className="px-4 py-3 text-left">{"Sales Rep"}</th>
                      <th className="px-4 py-3 text-left">{"Destination Warehouse"}</th>
                      <th className="px-4 py-3 text-left">{"Products"}</th>
                      <th className="px-4 py-3 text-left">{"Submitted"}</th>
                      <th className="px-4 py-3 text-left">{"Status"}</th>
                      <th className="px-4 py-3 text-right">{"Action"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {returns.map((stockReturn) => (
                      <tr key={stockReturn.id} className="hover:bg-muted/20">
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
                            {stockReturn.warehouse.name}
                          </td>
                          <td className="px-4 py-3">
                            <div className="space-y-1">
                              {aggregateProductQuantities(
                                stockReturn.items,
                                (item) => item.declaredQty
                              ).map(({ product, quantity }) => (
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
            )}
          </div>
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
