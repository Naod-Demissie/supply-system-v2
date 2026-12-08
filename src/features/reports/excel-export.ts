import ExcelJS from "exceljs";
import { formatEthiopian } from "@/lib/calendar/ethiopian";
import { formatDateOnly } from "@/lib/calendar/date-utils";

export async function generateSalesExcel(data: {
  sales: Array<{
    receiptNo: string;
    soldAt: Date;
    soldByName: string;
    warehouseName: string;
    subtotal: string;
    vatAmount: string;
    total: string;
    payments: Array<{ method: string; amount: string }>;
  }>;
  totalSubtotal: string;
  totalVat: string;
  totalGross: string;
  paymentBreakdown: Record<string, string>;
}, calendarPref: "ETHIOPIAN" | "GREGORIAN" = "ETHIOPIAN"): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Pharmacy Management System";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Sales Report", {
    views: [{ showGridLines: true }],
  });

  // Title
  sheet.mergeCells("A1:G1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "Sales & Receipts Report (የሽያጭ ሪፖርት)";
  titleCell.font = { name: "Arial", size: 16, bold: true, color: { argb: "FF0F766E" } };
  titleCell.alignment = { vertical: "middle" };
  sheet.getRow(1).height = 30;

  // Summary Row
  sheet.addRow([]);
  sheet.addRow([
    "Total Subtotal (ex-VAT):",
    Number(data.totalSubtotal),
    "Total VAT:",
    Number(data.totalVat),
    "Gross Total:",
    Number(data.totalGross),
  ]);
  const sumRow = sheet.getRow(3);
  sumRow.font = { bold: true };
  sumRow.getCell(2).numFmt = '"ETB" #,##0.00';
  sumRow.getCell(4).numFmt = '"ETB" #,##0.00';
  sumRow.getCell(6).numFmt = '"ETB" #,##0.00';

  sheet.addRow([]);

  // Headers
  const headerRow = sheet.addRow([
    "Receipt # (ደረሰኝ)",
    calendarPref === "ETHIOPIAN" ? "Date (Ethiopian)" : "Date (Gregorian)",
    calendarPref === "ETHIOPIAN" ? "Date (Gregorian)" : "Date (Ethiopian)",
    "Warehouse (ቅርንጫፍ)",
    "Cashier (ገንዘብ ተቀባይ)",
    "Subtotal (ETB)",
    "VAT (ETB)",
    "Total (ETB)",
    "Payments",
  ]);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F766E" },
  };

  // Data
  for (const s of data.sales) {
    const d = new Date(s.soldAt);
    const row = sheet.addRow([
      s.receiptNo,
      formatDateOnly(d, { calendar: calendarPref, style: "short" }),
      calendarPref === "ETHIOPIAN"
        ? formatDateOnly(d, { calendar: "GREGORIAN", style: "short" })
        : formatEthiopian(d),
      s.warehouseName,
      s.soldByName,
      Number(s.subtotal),
      Number(s.vatAmount),
      Number(s.total),
      s.payments.map((p) => `${p.method}: ${p.amount}`).join(", "),
    ]);
    row.getCell(6).numFmt = '"ETB" #,##0.00';
    row.getCell(7).numFmt = '"ETB" #,##0.00';
    row.getCell(8).numFmt = '"ETB" #,##0.00';
  }

  sheet.columns = [
    { width: 22 },
    { width: 16 },
    { width: 22 },
    { width: 20 },
    { width: 20 },
    { width: 16 },
    { width: 14 },
    { width: 16 },
    { width: 26 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function generateProfitExcel(data: {
  revenueExVat: string;
  cogs: string;
  grossProfit: string;
  grossMarginPct: number;
  operatingExpenses: string;
  netProfit: string;
  branchBreakdown: Array<{
    warehouseName: string;
    revenue: string;
    cogs: string;
    grossProfit: string;
    grossMarginPct: number;
    expenses: string;
    netProfit: string;
  }>;
}): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Profit & Loss", {
    views: [{ showGridLines: true }],
  });

  sheet.mergeCells("A1:G1");
  const title = sheet.getCell("A1");
  title.value = "Profit & Loss Statement (የትርፍና ኪሳራ መግለጫ)";
  title.font = { name: "Arial", size: 16, bold: true, color: { argb: "FF0F766E" } };
  sheet.getRow(1).height = 30;

  sheet.addRow([]);
  sheet.addRow(["Financial Summary (ETB)", "Amount"]);
  sheet.getRow(3).font = { bold: true };

  const addSummaryLine = (label: string, val: string | number, isMargin = false) => {
    const r = sheet.addRow([label, isMargin ? `${val}%` : Number(val)]);
    if (!isMargin) r.getCell(2).numFmt = '"ETB" #,##0.00';
    return r;
  };

  addSummaryLine("Revenue (ex-VAT) / ጠቅላላ ገቢ", data.revenueExVat);
  addSummaryLine("Cost of Goods Sold (COGS) / የተሸጡ እቃዎች ወጪ", data.cogs);
  const gpRow = addSummaryLine("Gross Profit / ጠቅላላ ትርፍ", data.grossProfit);
  gpRow.font = { bold: true };
  addSummaryLine("Gross Margin % / የትርፍ ህዳግ", data.grossMarginPct, true);
  addSummaryLine("Operating Expenses / የስራ ማስኬጃ ወጪዎች", data.operatingExpenses);
  const npRow = addSummaryLine("Net Profit / የተጣራ ትርፍ", data.netProfit);
  npRow.font = { bold: true, color: { argb: "FF0F766E" } };

  sheet.addRow([]);
  sheet.addRow(["Warehouse Breakdown / የቅርንጫፎች ዝርዝር"]);
  sheet.getRow(11).font = { bold: true, size: 13 };

  const branchHeader = sheet.addRow([
    "Warehouse (ቅርንጫፍ)",
    "Revenue (ex-VAT)",
    "COGS",
    "Gross Profit",
    "Margin %",
    "Expenses",
    "Net Profit",
  ]);
  branchHeader.font = { bold: true, color: { argb: "FFFFFFFF" } };
  branchHeader.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F766E" },
  };

  for (const b of data.branchBreakdown) {
    const row = sheet.addRow([
      b.warehouseName,
      Number(b.revenue),
      Number(b.cogs),
      Number(b.grossProfit),
      `${b.grossMarginPct}%`,
      Number(b.expenses),
      Number(b.netProfit),
    ]);
    row.getCell(2).numFmt = '"ETB" #,##0.00';
    row.getCell(3).numFmt = '"ETB" #,##0.00';
    row.getCell(4).numFmt = '"ETB" #,##0.00';
    row.getCell(6).numFmt = '"ETB" #,##0.00';
    row.getCell(7).numFmt = '"ETB" #,##0.00';
  }

  sheet.columns = [
    { width: 28 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 12 },
    { width: 18 },
    { width: 18 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function generateValuationExcel(data: {
  totalQuantity: number;
  totalValuation: string;
  items: Array<{
    warehouseName: string;
    productName: string;
    genericName?: string | null;
    sku: string;
    batchNumber: string;
    expiryDate: Date;
    quantityOnHand: number;
    unitCost: string;
    valuation: string;
  }>;
}, calendarPref: "ETHIOPIAN" | "GREGORIAN" = "ETHIOPIAN"): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Inventory Valuation");

  sheet.mergeCells("A1:G1");
  const title = sheet.getCell("A1");
  title.value = "Inventory Valuation Report (የዕቃ ክምችት ዋጋ ሪፖርት)";
  title.font = { name: "Arial", size: 16, bold: true, color: { argb: "FF0F766E" } };

  sheet.addRow([]);
  sheet.addRow([
    "Total Batches / Units:",
    data.totalQuantity,
    "Total Asset Valuation:",
    Number(data.totalValuation),
  ]);
  const sRow = sheet.getRow(3);
  sRow.font = { bold: true };
  sRow.getCell(4).numFmt = '"ETB" #,##0.00';

  sheet.addRow([]);
  const header = sheet.addRow([
    "Warehouse (ቅርንጫፍ)",
    "Product Name (መድኃኒት)",
    "SKU",
    "Batch # (ባች)",
    "Expiry Date",
    "On Hand (Qty)",
    "Unit Cost (ETB)",
    "Valuation (ETB)",
  ]);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F766E" },
  };

  for (const item of data.items) {
    const row = sheet.addRow([
      item.warehouseName,
      item.productName,
      item.sku,
      item.batchNumber,
      formatDateOnly(item.expiryDate, {
        calendar: calendarPref,
        style: "short",
      }),
      item.quantityOnHand,
      Number(item.unitCost),
      Number(item.valuation),
    ]);
    row.getCell(7).numFmt = '"ETB" #,##0.0000';
    row.getCell(8).numFmt = '"ETB" #,##0.00';
  }

  sheet.columns = [
    { width: 20 },
    { width: 28 },
    { width: 14 },
    { width: 16 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
    { width: 18 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function generateExpiryExcel(data: {
  alertDays: number;
  expiredCount: number;
  expiringSoonCount: number;
  totalValueAtRisk: string;
  items: Array<{
    warehouseName: string;
    productName: string;
    sku: string;
    batchNumber: string;
    expiryDate: Date;
    daysRemaining: number;
    isExpired: boolean;
    quantityOnHand: number;
    unitCost: string;
    valueAtRisk: string;
  }>;
}, calendarPref: "ETHIOPIAN" | "GREGORIAN" = "ETHIOPIAN"): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Expiry Report");

  sheet.mergeCells("A1:G1");
  const title = sheet.getCell("A1");
  title.value = `Expiry & Value-at-Risk Report (${data.alertDays} Days Window)`;
  title.font = { name: "Arial", size: 16, bold: true, color: { argb: "FFB91C1C" } };

  sheet.addRow([]);
  sheet.addRow([
    "Expired Batches:",
    data.expiredCount,
    "Expiring Soon:",
    data.expiringSoonCount,
    "Total Value at Risk:",
    Number(data.totalValueAtRisk),
  ]);
  const sRow = sheet.getRow(3);
  sRow.font = { bold: true };
  sRow.getCell(6).numFmt = '"ETB" #,##0.00';

  sheet.addRow([]);
  const header = sheet.addRow([
    "Warehouse (ቅርንጫፍ)",
    "Product Name (መድኃኒት)",
    "Batch #",
    "Expiry Date",
    "Days Left",
    "Status",
    "On Hand",
    "Unit Cost (ETB)",
    "Value at Risk (ETB)",
  ]);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF991B1B" },
  };

  for (const item of data.items) {
    const row = sheet.addRow([
      item.warehouseName,
      item.productName,
      item.batchNumber,
      formatDateOnly(item.expiryDate, {
        calendar: calendarPref,
        style: "short",
      }),
      item.daysRemaining,
      item.isExpired ? "EXPIRED (ጊዜው ያለፈበት)" : "EXPIRING SOON",
      item.quantityOnHand,
      Number(item.unitCost),
      Number(item.valueAtRisk),
    ]);
    row.getCell(8).numFmt = '"ETB" #,##0.0000';
    row.getCell(9).numFmt = '"ETB" #,##0.00';
  }

  sheet.columns = [
    { width: 20 },
    { width: 28 },
    { width: 16 },
    { width: 14 },
    { width: 12 },
    { width: 20 },
    { width: 12 },
    { width: 16 },
    { width: 20 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function generateLowStockExcel(data: {
  totalLowStock: number;
  items: Array<{
    warehouseName: string;
    productName: string;
    genericName?: string | null;
    sku: string;
    categoryName: string;
    onHand: number;
    reorderLevel: number;
    deficit: number;
  }>;
}): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Low Stock Report");

  sheet.mergeCells("A1:G1");
  const title = sheet.getCell("A1");
  title.value = "Low Stock & Reorder Report (ዝቅተኛ ክምችት ሪፖርት)";
  title.font = { name: "Arial", size: 16, bold: true, color: { argb: "FFC2410C" } };

  sheet.addRow([]);
  sheet.addRow(["Total Items Below Reorder Level:", data.totalLowStock]);
  sheet.getRow(3).font = { bold: true };

  sheet.addRow([]);
  const header = sheet.addRow([
    "Warehouse (ቅርንጫፍ)",
    "Product Name (መድኃኒት)",
    "Generic Name",
    "Category",
    "Current Stock",
    "Reorder Level",
    "Shortage Deficit",
  ]);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFC2410C" },
  };

  for (const item of data.items) {
    sheet.addRow([
      item.warehouseName,
      item.productName,
      item.genericName || "-",
      item.categoryName,
      item.onHand,
      item.reorderLevel,
      item.deficit,
    ]);
  }

  sheet.columns = [
    { width: 20 },
    { width: 28 },
    { width: 24 },
    { width: 18 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function generatePayablesExcel(data: {
  totalInvoices: number;
  overdueCount: number;
  totalBalanceDue: string;
  items: Array<{
    invoiceNo: string;
    warehouseName: string;
    supplierName: string;
    supplierPhone?: string | null;
    invoiceDate: Date;
    dueDate?: Date | null;
    amount: string;
    paidAmount: string;
    balanceDue: string;
    isOverdue: boolean;
  }>;
}, calendarPref: "ETHIOPIAN" | "GREGORIAN" = "ETHIOPIAN"): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Payables Report");

  sheet.mergeCells("A1:G1");
  const title = sheet.getCell("A1");
  title.value = "Supplier Payables Report (የአቅራቢዎች ክፍያ ዕዳ ሪፖርት)";
  title.font = { name: "Arial", size: 16, bold: true, color: { argb: "FF0F766E" } };

  sheet.addRow([]);
  sheet.addRow([
    "Open Invoices:",
    data.totalInvoices,
    "Overdue Invoices:",
    data.overdueCount,
    "Total Outstanding Payables:",
    Number(data.totalBalanceDue),
  ]);
  const sRow = sheet.getRow(3);
  sRow.font = { bold: true };
  sRow.getCell(6).numFmt = '"ETB" #,##0.00';

  sheet.addRow([]);
  const header = sheet.addRow([
    "Invoice #",
    "Warehouse",
    "Supplier (አቅራቢ)",
    "Phone",
    "Due Date",
    "Total Amount",
    "Paid Amount",
    "Balance Due",
    "Overdue?",
  ]);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F766E" },
  };

  for (const item of data.items) {
    const row = sheet.addRow([
      item.invoiceNo,
      item.warehouseName,
      item.supplierName,
      item.supplierPhone || "-",
      item.dueDate
        ? formatDateOnly(item.dueDate, {
          calendar: calendarPref,
          style: "short",
        })
        : "-",
      Number(item.amount),
      Number(item.paidAmount),
      Number(item.balanceDue),
      item.isOverdue ? "OVERDUE" : "OK",
    ]);
    row.getCell(6).numFmt = '"ETB" #,##0.00';
    row.getCell(7).numFmt = '"ETB" #,##0.00';
    row.getCell(8).numFmt = '"ETB" #,##0.00';
  }

  sheet.columns = [
    { width: 16 },
    { width: 18 },
    { width: 26 },
    { width: 16 },
    { width: 14 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 12 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function generateCreditExcel(data: {
  totalAccounts: number;
  totalReceivable: string;
  items: Array<{
    name: string;
    phone?: string | null;
    warehouseName: string;
    balance: string;
    lastPaymentDate?: Date | null;
    lastPaymentAmount?: string | null;
    daysSincePayment?: number | null;
  }>;
}, calendarPref: "ETHIOPIAN" | "GREGORIAN" = "ETHIOPIAN"): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Credit Accounts");

  sheet.mergeCells("A1:F1");
  const title = sheet.getCell("A1");
  title.value = "Customer Credit Receivables Report (የደንበኞች የብድር ሒሳብ ሪፖርት)";
  title.font = { name: "Arial", size: 16, bold: true, color: { argb: "FF0F766E" } };

  sheet.addRow([]);
  sheet.addRow([
    "Total Credit Accounts:",
    data.totalAccounts,
    "Total Outstanding Receivable:",
    Number(data.totalReceivable),
  ]);
  const sRow = sheet.getRow(3);
  sRow.font = { bold: true };
  sRow.getCell(4).numFmt = '"ETB" #,##0.00';

  sheet.addRow([]);
  const header = sheet.addRow([
    "Customer Name (ደንበኛ)",
    "Phone",
    "Warehouse",
    "Outstanding Balance",
    "Last Payment Date",
    "Last Payment (ETB)",
  ]);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F766E" },
  };

  for (const item of data.items) {
    const row = sheet.addRow([
      item.name,
      item.phone || "-",
      item.warehouseName,
      Number(item.balance),
      item.lastPaymentDate
        ? formatDateOnly(item.lastPaymentDate, {
          calendar: calendarPref,
          style: "short",
        })
        : "-",
      item.lastPaymentAmount ? Number(item.lastPaymentAmount) : "-",
    ]);
    row.getCell(4).numFmt = '"ETB" #,##0.00';
    if (item.lastPaymentAmount) {
      row.getCell(6).numFmt = '"ETB" #,##0.00';
    }
  }

  sheet.columns = [
    { width: 26 },
    { width: 16 },
    { width: 20 },
    { width: 20 },
    { width: 18 },
    { width: 18 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
