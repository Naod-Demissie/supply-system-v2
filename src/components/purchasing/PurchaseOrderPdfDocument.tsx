import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { parseSupplierAddressAndAccounts } from "@/lib/constants/supplier-accounts";
import { BRAND } from "@/config/brand";

const styles = StyleSheet.create({
  page: {
    padding: 36,
    fontSize: 10,
    fontFamily: "Helvetica",
    color: "#1e293b",
    lineHeight: 1.4,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1.5,
    borderBottomColor: BRAND.colors.primary,
    paddingBottom: 14,
    marginBottom: 16,
  },
  titleCol: {
    flexDirection: "column",
  },
  orgName: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    color: BRAND.colors.primary,
    marginBottom: 4,
  },
  orgSub: {
    fontSize: 9,
    color: "#64748b",
  },
  orderTitleCol: {
    alignItems: "flex-end",
  },
  orderTitle: {
    fontSize: 14,
    fontFamily: "Helvetica-Bold",
    color: BRAND.colors.primary,
    marginBottom: 4,
  },
  orderMeta: {
    fontSize: 9,
    color: "#475569",
    marginBottom: 2,
  },
  infoGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
    backgroundColor: "#f8fafc",
    padding: 10,
    borderRadius: 4,
  },
  infoBlock: {
    width: "48%",
  },
  sectionTitle: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#334155",
    marginBottom: 4,
    textTransform: "uppercase",
  },
  infoText: {
    fontSize: 9,
    color: "#475569",
    marginBottom: 2,
  },
  table: {
    width: "100%",
    marginBottom: 20,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingVertical: 6,
    paddingHorizontal: 8,
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
    color: "#334155",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#e2e8f0",
    paddingVertical: 6,
    paddingHorizontal: 8,
    fontSize: 9,
  },
  colNum: { width: "6%" },
  colProduct: { width: "44%" },
  colUnit: { width: "14%" },
  colQty: { width: "12%", textAlign: "right" },
  colCost: { width: "12%", textAlign: "right" },
  colTotal: { width: "12%", textAlign: "right" },
  totalSection: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginBottom: 28,
  },
  totalBox: {
    width: "40%",
    borderTopWidth: 1.5,
    borderTopColor: BRAND.colors.primary,
    paddingTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  totalLabel: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  totalValue: {
    fontSize: 12,
    fontFamily: "Helvetica-Bold",
    color: BRAND.colors.primary,
  },
  notesSection: {
    marginBottom: 30,
    padding: 8,
    borderWidth: 0.5,
    borderColor: "#e2e8f0",
    borderRadius: 4,
  },
  notesTitle: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#475569",
    marginBottom: 3,
  },
  notesText: {
    fontSize: 8.5,
    color: "#64748b",
  },
  signatureRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 20,
  },
  signatureBox: {
    width: "42%",
    borderTopWidth: 1,
    borderTopColor: "#94a3b8",
    paddingTop: 6,
    alignItems: "center",
  },
  signatureTitle: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#475569",
  },
  signatureDate: {
    fontSize: 8,
    color: "#94a3b8",
    marginTop: 2,
  },
});

export interface PurchaseOrderPdfProps {
  order: {
    number: string;
    orderDate: Date;
    expectedDate: Date | null;
    status: string;
    notes: string | null;
    totalAmount: string;
    warehouse: {
      name: string;
      code: string;
      phone: string | null;
      streetAddress: string | null;
      region: string;
    };
    supplier: {
      name: string;
      contactPerson: string | null;
      phone: string | null;
      email: string | null;
      tin: string | null;
      address: string | null;
    };
    items: Array<{
      product: {
        name?: string;
        genericName?: string;
        brandName: string | null;
        strength: string | null;
      };
      productUnit: {
        name: string;
      };
      quantityOrdered: number;
      unitCost: string;
      totalCost: string;
    }>;
  };
  companyName: string;
  companyTin?: string;
  calendarPref?: "ETHIOPIAN" | "GREGORIAN";
}

export function PurchaseOrderPdfDocument({
  order,
  companyName,
  companyTin,
  calendarPref = "ETHIOPIAN",
}: PurchaseOrderPdfProps) {
  const primaryDate = (date: Date) =>
    formatDateOnly(date, { calendar: calendarPref, style: "short" });
  const secondaryDate = (date: Date) =>
    formatDateOnly(date, {
      calendar: calendarPref === "ETHIOPIAN" ? "GREGORIAN" : "ETHIOPIAN",
      style: "short",
    });
  const primaryCalendarLabel = calendarPref === "ETHIOPIAN" ? "E.C." : "G.C.";
  const secondaryCalendarLabel = calendarPref === "ETHIOPIAN" ? "G.C." : "E.C.";

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.titleCol}>
            <Text style={styles.orgName}>{companyName}</Text>
            <Text style={styles.orgSub}>
              Warehouse: {order.warehouse.name} ({order.warehouse.code})
            </Text>
            {companyTin && (
              <Text style={styles.orgSub}>TIN: {companyTin}</Text>
            )}
            {order.warehouse.phone && (
              <Text style={styles.orgSub}>Phone: {order.warehouse.phone}</Text>
            )}
          </View>
          <View style={styles.orderTitleCol}>
            <Text style={styles.orderTitle}>PURCHASE ORDER</Text>
            <Text style={styles.orderMeta}>PO #: {order.number}</Text>
            <Text style={styles.orderMeta}>
              Date ({primaryCalendarLabel}): {primaryDate(order.orderDate)}
            </Text>
            <Text style={styles.orderMeta}>
              Date ({secondaryCalendarLabel}): {secondaryDate(order.orderDate)}
            </Text>
            {order.expectedDate && (
              <Text style={styles.orderMeta}>
                Expected ({primaryCalendarLabel}):{" "}
                {primaryDate(order.expectedDate)}
              </Text>
            )}
            {order.expectedDate && (
              <Text style={styles.orderMeta}>
                Expected ({secondaryCalendarLabel}):{" "}
                {secondaryDate(order.expectedDate)}
              </Text>
            )}
            <Text style={styles.orderMeta}>Status: {order.status}</Text>
          </View>
        </View>

        {/* Info Grid */}
        <View style={styles.infoGrid}>
          <View style={styles.infoBlock}>
            <Text style={styles.sectionTitle}>Vendor / Supplier</Text>
            <Text style={[styles.infoText, { fontFamily: "Helvetica-Bold" }]}>
              {order.supplier.name}
            </Text>
            {order.supplier.contactPerson && (
              <Text style={styles.infoText}>
                Attn: {order.supplier.contactPerson}
              </Text>
            )}
            {order.supplier.phone && (
              <Text style={styles.infoText}>Phone: {order.supplier.phone}</Text>
            )}
            {order.supplier.email && (
              <Text style={styles.infoText}>Email: {order.supplier.email}</Text>
            )}
            {order.supplier.tin && (
              <Text style={styles.infoText}>TIN: {order.supplier.tin}</Text>
            )}
            {(() => {
              const parsed = parseSupplierAddressAndAccounts(order.supplier.address);
              return (
                <>
                  {parsed.address ? (
                    <Text style={styles.infoText}>Address: {parsed.address}</Text>
                  ) : null}
                  {parsed.accounts.length > 0 ? (
                    <Text style={styles.infoText}>
                      Accounts: {parsed.accounts.map((a) => `${a.bankName}: ${a.accountNumber}`).join(", ")}
                    </Text>
                  ) : null}
                </>
              );
            })()}
          </View>
          <View style={styles.infoBlock}>
            <Text style={styles.sectionTitle}>Deliver To</Text>
            <Text style={[styles.infoText, { fontFamily: "Helvetica-Bold" }]}>
              {companyName} — {order.warehouse.name}
            </Text>
            <Text style={styles.infoText}>Region: {order.warehouse.region}</Text>
            {order.warehouse.streetAddress && (
              <Text style={styles.infoText}>
                Address: {order.warehouse.streetAddress}
              </Text>
            )}
            {order.warehouse.phone && (
              <Text style={styles.infoText}>Phone: {order.warehouse.phone}</Text>
            )}
          </View>
        </View>

        {/* Item Table */}
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.colNum}>#</Text>
            <Text style={styles.colProduct}>Item Description</Text>
            <Text style={styles.colUnit}>Unit</Text>
            <Text style={styles.colQty}>Qty</Text>
            <Text style={styles.colCost}>Cost (ETB)</Text>
            <Text style={styles.colTotal}>Total (ETB)</Text>
          </View>
          {order.items.map((item, index) => {
            const baseName = item.product.name || item.product.genericName || "";
            const label = item.product.brandName
              ? `${baseName} (${item.product.brandName})`
              : baseName;
            const fullDesc = item.product.strength
              ? `${label} - ${item.product.strength}`
              : label;

            return (
              <View key={index} style={styles.tableRow}>
                <Text style={styles.colNum}>{index + 1}</Text>
                <Text style={styles.colProduct}>{fullDesc}</Text>
                <Text style={styles.colUnit}>{item.productUnit.name}</Text>
                <Text style={styles.colQty}>{item.quantityOrdered}</Text>
                <Text style={styles.colCost}>{item.unitCost}</Text>
                <Text style={styles.colTotal}>{item.totalCost}</Text>
              </View>
            );
          })}
        </View>

        {/* Totals */}
        <View style={styles.totalSection}>
          <View style={styles.totalBox}>
            <Text style={styles.totalLabel}>Total Amount:</Text>
            <Text style={styles.totalValue}>{order.totalAmount} ETB</Text>
          </View>
        </View>

        {/* Notes if any */}
        {order.notes && (
          <View style={styles.notesSection}>
            <Text style={styles.notesTitle}>Order Notes & Terms:</Text>
            <Text style={styles.notesText}>{order.notes}</Text>
          </View>
        )}

        {/* Signatures */}
        <View style={styles.signatureRow}>
          <View style={styles.signatureBox}>
            <Text style={styles.signatureTitle}>Authorized Signature</Text>
            <Text style={styles.signatureDate}>Warehouse Manager / Owner</Text>
          </View>
          <View style={styles.signatureBox}>
            <Text style={styles.signatureTitle}>Supplier Acknowledgement</Text>
            <Text style={styles.signatureDate}>Date / Stamp</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}
