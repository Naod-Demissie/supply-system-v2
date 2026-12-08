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
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  salesUser: { id: string; name: string };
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
  salesUser: { id: string; name: string };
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
  salesUser: { id: string; name: string };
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
  const [tab, setTab] = useState(initialTab);
  const [dateRange, setDateRange] = useState(initialDateRange);
  const [isAcknowledging, startAcknowledgement] = useTransition();
  const [isRejecting, setIsRejecting] = useState(false);
  const [requestToReject, setRequestToReject] = useState<RequestRow | null>(
    null
  );

  const updateQuery = (updates: Record<string, string | undefined>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    const query = params.toString();
    router.replace(`/inventory/issues${query ? `?${query}` : ""}`);
  };

  const handleTabChange = (value: string | null) => {
    if (value !== "issues" && value !== "returns") return;
    setTab(value);
    updateQuery({ tab: value });
  };

  const handleDateRangeChange = (value?: DateRangePickerValue) => {
    setDateRange(value ?? {});
    updateQuery({
      from: value?.from,
      to: value?.to,
      tab,
    });
  };

  const renderDateFilter = () => (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <DateRangePicker
        value={dateRange}
        onChange={handleDateRangeChange}
        ariaLabel={"Date Filter"}
        placeholder={"Date Filter"}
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
        toast.success("Return Acknowledged");
        router.refresh();
      } else {
        toast.error("Return Acknowledge Failed");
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
        toast.success("Request Rejected");
        setRequestToReject(null);
        router.refresh();
      } else {
        toast.error("Request Reject Failed");
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Request Reject Failed"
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
        return "Converted";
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
      <InventoryTabHeader tabKey="issuesReturns" />
      {summary && <InventorySummaryCards {...summary} isCashier={isCashier} />}
      <InventoryNavTabs />

      <Tabs value={tab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList>
          <TabsTrigger value="issues">
            <PackagePlus className="size-4" />
            <span>{"Issues"}</span>
          </TabsTrigger>
          <TabsTrigger value="returns">
            <RotateCcw className="size-4" />
            <span>{"Returns"}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="issues" className="space-y-4">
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
                  {"New Stock Request"}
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
          <Card>
            <CardContent className="p-0">
              {issueTableRows.length === 0 ? (
                <TableEmptyState title={"No Issues"} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-sm">
                    <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs uppercase">
                      <tr>
                        <th className="px-4 py-3">{"Issue Number"}</th>
                        <th className="px-4 py-3">{"Source Warehouse"}</th>
                        <th className="px-4 py-3">{"Van Sales Rep"}</th>
                        <th className="px-4 py-3">{"Products"}</th>
                        <th className="px-4 py-3">{"Created Date"}</th>
                        <th className="px-4 py-3">{"Status"}</th>
                        <th className="px-4 py-3 text-right">{"Action"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {issueTableRows.map((row) =>
                        row.type === "request" ? (
                          <tr
                            key={`request-${row.id}`}
                            className="hover:bg-muted/30"
                          >
                            <td className="px-4 py-3 font-medium">
                              {row.request.number}
                            </td>
                            <td className="text-muted-foreground px-4 py-3">
                              {"Pending Issue"}
                            </td>
                            <td className="px-4 py-3">
                              {row.request.salesUser.name}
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
                                      {"Reject Request"}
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
                            <td className="px-4 py-3 font-medium">
                              {row.issue.number}
                            </td>
                            <td className="px-4 py-3">
                              {row.issue.warehouse.name}
                            </td>
                            <td className="px-4 py-3">
                              {row.issue.salesUser.name} (
                              {row.issue.vanWarehouse.code})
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
                                {"View Details"}
                              </Link>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="returns">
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
          <Card>
            <CardContent className="p-0">
              {returns.length === 0 ? (
                <TableEmptyState title={"No Returns"} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs uppercase">
                      <tr>
                        <th className="px-4 py-3">{"Return Number"}</th>
                        <th className="px-4 py-3">{"Sales Rep"}</th>
                        <th className="px-4 py-3">{"Destination"}</th>
                        <th className="px-4 py-3">{"Products"}</th>
                        <th className="px-4 py-3">{"Submitted Date"}</th>
                        <th className="px-4 py-3">{"Status"}</th>
                        <th className="px-4 py-3 text-right">{"Action"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {returns.map((stockReturn) => (
                        <tr key={stockReturn.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 font-medium">
                            {stockReturn.number}
                          </td>
                          <td className="px-4 py-3">
                            {stockReturn.salesUser.name} (
                            {stockReturn.vanWarehouse.code})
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
                                  ? "Count Return"
                                  : "View Details"}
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
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      <ConfirmDialog
        open={requestToReject !== null}
        onOpenChange={(open) => {
          if (!open && !isRejecting) setRequestToReject(null);
        }}
        title={"Reject Request Title"}
        description={
          requestToReject
            ? `Reject Request Description (${requestToReject.number})`
            : undefined
        }
        confirmText={"Reject Request"}
        cancelText={"Cancel"}
        onConfirm={rejectRequest}
        isLoading={isRejecting}
      />
    </div>
  );
}
