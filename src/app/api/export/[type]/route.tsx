import { NextRequest, NextResponse } from "next/server";
import { getSession, AppUser } from "@/lib/auth/session";
import { assertWarehouseAccess, requirePermission } from "@/lib/rbac/guards";
import { Role } from "@prisma/client";
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import {
  formatDateOnly,
  parseReportDateRange,
} from "@/lib/calendar/date-utils";
import {
  getSalesReport,
  getProfitReport,
  getInventoryValuationReport,
  getExpiryReport,
  getLowStockReport,
  getPayablesReport,
  getCreditReceivableReport,
} from "@/features/reports/queries";
import {
  generateSalesExcel,
  generateProfitExcel,
  generateValuationExcel,
  generateExpiryExcel,
  generateLowStockExcel,
  generatePayablesExcel,
  generateCreditExcel,
} from "@/features/reports/excel-export";
import { ReportPdfDocument } from "@/features/reports/pdf-export";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ type: string }> }
) {
  const session = await getSession();
  if (!session?.user) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const rawUser = session.user as unknown as Record<string, unknown>;
  const user: AppUser = {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: (rawUser.role as Role) ?? Role.SALES,
    isActive: rawUser.isActive !== false,
    phone: rawUser.phone as string | null | undefined,
    locale: (rawUser.locale as string) ?? "en",
    calendarPref: (rawUser.calendarPref as "ETHIOPIAN" | "GREGORIAN") ?? "ETHIOPIAN",
  };
  const calendarCookie = request.cookies.get("supply_calendar")?.value;
  const calendarPref =
    calendarCookie === "ETHIOPIAN" || calendarCookie === "GREGORIAN"
      ? calendarCookie
      : user.calendarPref;

  // Cashiers strictly cannot export reports
  if (user.role === Role.SALES) {
    return new NextResponse("Forbidden: Cashiers cannot export reports", { status: 403 });
  }

  try {
    requirePermission(user, "report:view");
    requirePermission(user, "report:export");
  } catch {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const { type } = await props.params;
  const searchParams = request.nextUrl.searchParams;
  const format = searchParams.get("format") || "excel";
  if (format !== "excel" && format !== "pdf") {
    return new NextResponse("Invalid export format", { status: 400 });
  }
  const warehouseId = searchParams.get("warehouseId") || undefined;
  const dateStr = searchParams.get("date");
  const dateFromStr = dateStr || searchParams.get("dateFrom");
  const dateToStr = dateStr || searchParams.get("dateTo");
  const alertDaysStr = searchParams.get("alertDays");

  const { dateFrom, dateTo } = parseReportDateRange(dateFromStr, dateToStr);
  const alertDays = alertDaysStr ? parseInt(alertDaysStr, 10) : undefined;

  // Pharmacist restrictions: only valuation, expiry, low-stock for assigned warehouse
  if (user.role === Role.STORE_KEEPER) {
    if (!["valuation", "expiry", "low-stock"].includes(type)) {
      return new NextResponse("Forbidden for Pharmacist role", { status: 403 });
    }
  }

  if (warehouseId && warehouseId !== "ALL") {
    try {
      assertWarehouseAccess(user, warehouseId);
    } catch {
      return new NextResponse("Forbidden: No warehouse access", { status: 403 });
    }
  }

  try {
    let fileBuffer: Buffer;
    let filename: string;
    const now = new Date();
    const dateStamp = now.toISOString().slice(0, 10);

    if (format === "excel") {
      switch (type) {
        case "sales": {
          const data = await getSalesReport({ warehouseId, dateFrom, dateTo });
          fileBuffer = await generateSalesExcel(data, calendarPref);
          filename = `sales-report-${dateStamp}.xlsx`;
          break;
        }
        case "profit": {
          const data = await getProfitReport({ warehouseId, dateFrom, dateTo });
          fileBuffer = await generateProfitExcel(data);
          filename = `profit-report-${dateStamp}.xlsx`;
          break;
        }
        case "valuation": {
          const data = await getInventoryValuationReport({ warehouseId });
          fileBuffer = await generateValuationExcel(data, calendarPref);
          filename = `inventory-valuation-${dateStamp}.xlsx`;
          break;
        }
        case "expiry": {
          const data = await getExpiryReport({ warehouseId, alertDays });
          fileBuffer = await generateExpiryExcel(data, calendarPref);
          filename = `expiry-report-${dateStamp}.xlsx`;
          break;
        }
        case "low-stock": {
          const data = await getLowStockReport({ warehouseId });
          fileBuffer = await generateLowStockExcel(data);
          filename = `low-stock-report-${dateStamp}.xlsx`;
          break;
        }
        case "payables": {
          const data = await getPayablesReport({ warehouseId });
          fileBuffer = await generatePayablesExcel(data, calendarPref);
          filename = `payables-report-${dateStamp}.xlsx`;
          break;
        }
        case "credit": {
          const data = await getCreditReceivableReport({ warehouseId });
          fileBuffer = await generateCreditExcel(data, calendarPref);
          filename = `credit-receivables-${dateStamp}.xlsx`;
          break;
        }
        default:
          return new NextResponse("Invalid report type", { status: 400 });
      }

      return new NextResponse(new Uint8Array(fileBuffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    } else {
      // PDF format
      const setting = await db.setting.findUnique({
        where: { id: "singleton" },
        select: { companyName: true, logoDataUrl: true },
      });
      let pdfElement: React.ReactElement;
      filename = `${type}-report-${dateStamp}.pdf`;

      switch (type) {
        case "sales": {
          const data = await getSalesReport({ warehouseId, dateFrom, dateTo });
          pdfElement = (
            <ReportPdfDocument
              title="Sales & Receipts Report"
              subtitle={`Total Gross: ETB ${data.totalGross} | Total VAT: ETB ${data.totalVat}`}
              generatedAt={now}
              summary={[
                { label: "Sales Count", value: String(data.salesCount) },
                { label: "Subtotal (ex-VAT)", value: `ETB ${data.totalSubtotal}` },
                { label: "Total VAT", value: `ETB ${data.totalVat}` },
                { label: "Gross Revenue", value: `ETB ${data.totalGross}` },
              ]}
              columns={[
                { header: "Receipt #", width: "20%" },
                { header: "Warehouse", width: "16%" },
                { header: "Cashier", width: "16%" },
                { header: "Subtotal (ETB)", width: "16%", align: "right" },
                { header: "VAT (ETB)", width: "14%", align: "right" },
                { header: "Total (ETB)", width: "18%", align: "right" },
              ]}
              rows={data.sales.slice(0, 80).map((s) => [
                s.receiptNo,
                s.warehouseName,
                s.soldByName,
                s.subtotal,
                s.vatAmount,
                s.total,
              ])}
            />
          );
          break;
        }
        case "profit": {
          const data = await getProfitReport({ warehouseId, dateFrom, dateTo });
          pdfElement = (
            <ReportPdfDocument
              title="Profit & Loss Statement"
              subtitle={`Net Profit: ETB ${data.netProfit} | Gross Margin: ${data.grossMarginPct}%`}
              generatedAt={now}
              summary={[
                { label: "Revenue (ex-VAT)", value: `ETB ${data.revenueExVat}` },
                { label: "COGS", value: `ETB ${data.cogs}` },
                { label: "Gross Profit", value: `ETB ${data.grossProfit}` },
                { label: "Gross Margin", value: `${data.grossMarginPct}%` },
                { label: "Operating Expenses", value: `ETB ${data.operatingExpenses}` },
                { label: "Net Profit", value: `ETB ${data.netProfit}` },
              ]}
              columns={[
                { header: "Warehouse", width: "25%" },
                { header: "Revenue (ETB)", width: "15%", align: "right" },
                { header: "COGS (ETB)", width: "15%", align: "right" },
                { header: "Gross Profit (ETB)", width: "15%", align: "right" },
                { header: "Margin %", width: "12%", align: "right" },
                { header: "Expenses (ETB)", width: "18%", align: "right" },
              ]}
              rows={data.branchBreakdown.map((b) => [
                b.warehouseName,
                b.revenue,
                b.cogs,
                b.grossProfit,
                `${b.grossMarginPct}%`,
                b.expenses,
              ])}
            />
          );
          break;
        }
        case "valuation": {
          const data = await getInventoryValuationReport({ warehouseId });
          pdfElement = (
            <ReportPdfDocument
              title="Inventory Valuation Report"
              subtitle={`Total Inventory Asset Value: ETB ${data.totalValuation}`}
              generatedAt={now}
              summary={[
                { label: "Total Batches", value: String(data.items.length) },
                { label: "Total Stock Units", value: String(data.totalQuantity) },
                { label: "Total Asset Valuation", value: `ETB ${data.totalValuation}` },
              ]}
              columns={[
                { header: "Product Name", width: "26%" },
                { header: "Warehouse", width: "16%" },
                { header: "Batch #", width: "16%" },
                { header: "Expiry", width: "14%" },
                { header: "Qty", width: "10%", align: "right" },
                { header: "Valuation (ETB)", width: "18%", align: "right" },
              ]}
              rows={data.items.slice(0, 100).map((i) => [
                i.productName,
                i.warehouseName,
                i.batchNumber,
                formatDateOnly(i.expiryDate, {
                  calendar: calendarPref,
                  style: "short",
                }),
                String(i.quantityOnHand),
                i.valuation,
              ])}
            />
          );
          break;
        }
        case "expiry": {
          const data = await getExpiryReport({ warehouseId, alertDays });
          pdfElement = (
            <ReportPdfDocument
              title={`Expiry & Value-at-Risk Report (${data.alertDays} Days)`}
              subtitle={`Total Value at Risk: ETB ${data.totalValueAtRisk}`}
              generatedAt={now}
              summary={[
                { label: "Expired Batches", value: String(data.expiredCount) },
                { label: "Expiring Soon", value: String(data.expiringSoonCount) },
                { label: "Value at Risk", value: `ETB ${data.totalValueAtRisk}` },
              ]}
              columns={[
                { header: "Product", width: "26%" },
                { header: "Batch #", width: "16%" },
                { header: "Expiry Date", width: "14%" },
                { header: "Status", width: "16%" },
                { header: "On Hand", width: "10%", align: "right" },
                { header: "Value at Risk", width: "18%", align: "right" },
              ]}
              rows={data.items.slice(0, 100).map((i) => [
                i.productName,
                i.batchNumber,
                formatDateOnly(i.expiryDate, {
                  calendar: calendarPref,
                  style: "short",
                }),
                i.isExpired ? "EXPIRED" : `${i.daysRemaining}d left`,
                String(i.quantityOnHand),
                i.valueAtRisk,
              ])}
            />
          );
          break;
        }
        case "low-stock": {
          const data = await getLowStockReport({ warehouseId });
          pdfElement = (
            <ReportPdfDocument
              title="Low Stock & Reorder Report"
              subtitle={`Total Items Below Reorder Level: ${data.totalLowStock}`}
              generatedAt={now}
              summary={[
                { label: "Items Below Reorder Level", value: String(data.totalLowStock) },
              ]}
              columns={[
                { header: "Product Name", width: "28%" },
                { header: "Category", width: "18%" },
                { header: "Warehouse", width: "18%" },
                { header: "On Hand", width: "12%", align: "right" },
                { header: "Reorder Lvl", width: "12%", align: "right" },
                { header: "Deficit", width: "12%", align: "right" },
              ]}
              rows={data.items.slice(0, 100).map((i) => [
                i.productName,
                i.categoryName,
                i.warehouseName,
                String(i.onHand),
                String(i.reorderLevel),
                String(i.deficit),
              ])}
            />
          );
          break;
        }
        case "payables": {
          const data = await getPayablesReport({ warehouseId });
          pdfElement = (
            <ReportPdfDocument
              title="Supplier Payables Report"
              subtitle={`Total Outstanding: ETB ${data.totalBalanceDue} | Overdue: ${data.overdueCount}`}
              generatedAt={now}
              summary={[
                { label: "Open Invoices", value: String(data.totalInvoices) },
                { label: "Overdue Invoices", value: String(data.overdueCount) },
                { label: "Outstanding Balance", value: `ETB ${data.totalBalanceDue}` },
              ]}
              columns={[
                { header: "Invoice #", width: "18%" },
                { header: "Supplier", width: "24%" },
                { header: "Due Date", width: "16%" },
                { header: "Status", width: "14%" },
                { header: "Total (ETB)", width: "14%", align: "right" },
                { header: "Balance (ETB)", width: "14%", align: "right" },
              ]}
              rows={data.items.map((i: { invoiceNo: string; supplierName: string; dueDate?: Date | string | null; isOverdue: boolean; status: string; amount: string; balanceDue: string }) => [
                i.invoiceNo,
                i.supplierName,
                i.dueDate
                  ? formatDateOnly(i.dueDate, {
                    calendar: calendarPref,
                    style: "short",
                  })
                  : "-",
                i.isOverdue ? "OVERDUE" : i.status,
                i.amount,
                i.balanceDue,
              ])}
            />
          );
          break;
        }
        case "credit": {
          const data = await getCreditReceivableReport({ warehouseId });
          pdfElement = (
            <ReportPdfDocument
              title="Customer Credit Receivables"
              subtitle={`Total Outstanding: ETB ${data.totalReceivable}`}
              generatedAt={now}
              summary={[
                { label: "Credit Accounts", value: String(data.totalAccounts) },
                { label: "Total Outstanding", value: `ETB ${data.totalReceivable}` },
              ]}
              columns={[
                { header: "Customer", width: "30%" },
                { header: "Phone", width: "20%" },
                { header: "Warehouse", width: "20%" },
                { header: "Last Paid", width: "15%" },
                { header: "Balance (ETB)", width: "15%", align: "right" },
              ]}
              rows={data.items.map((i: { name: string; phone?: string | null; warehouseName: string; lastPaymentDate?: Date | string | null; balance: string }) => [
                i.name,
                i.phone || "-",
                i.warehouseName,
                i.lastPaymentDate
                  ? formatDateOnly(i.lastPaymentDate, {
                    calendar: calendarPref,
                    style: "short",
                  })
                  : "-",
                i.balance,
              ])}
            />
          );
          break;
        }
        default:
          return new NextResponse("Invalid report type", { status: 400 });
      }

      const pdfNode = await renderToBuffer(
        React.cloneElement(pdfElement, {
          companyName: setting?.companyName,
          logoUrl: setting?.logoDataUrl,
        } as Record<string, unknown>) as unknown as Parameters<typeof renderToBuffer>[0]
      );
      return new NextResponse(new Uint8Array(pdfNode), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }
  } catch (error) {
    console.error("Export error:", error);
    return new NextResponse("Export generation failed", { status: 500 });
  }
}
