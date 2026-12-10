import React from "react";
import { Document, Page, Text, View, StyleSheet, Image } from "@react-pdf/renderer";
import { formatEatDateTime } from "@/lib/calendar/date-utils";
import { registerEthiopicPdfFonts, sanitizePdfLogoUrl } from "@/lib/pdf/fonts";
import { resolvePaymentMethodInfo } from "@/lib/constants/payment-methods";
import { PaymentMethod } from "@prisma/client";
import { BRAND } from "@/config/brand";

// Register custom Ethiopic TTF font so Amharic and English glyphs render perfectly
registerEthiopicPdfFonts();

const styles = StyleSheet.create({
  page: {
    paddingTop: 32,
    paddingHorizontal: 32,
    paddingBottom: 56,
    fontSize: 9,
    fontFamily: "NotoSansEthiopic",
    color: "#1e293b",
    lineHeight: 1.4,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 1.5,
    borderBottomColor: BRAND.colors.primary,
    paddingBottom: 14,
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "flex-start",
    width: "58%",
  },
  headerLogo: {
    width: 48,
    height: 48,
    objectFit: "contain",
    borderRadius: 4,
    marginRight: 10,
  },
  headerLeftDetails: {
    width: "78%",
  },
  headerLeftDetailsNoLogo: {
    width: "100%",
  },
  orgTitle: {
    fontSize: 16,
    fontFamily: "NotoSansEthiopic",
    fontWeight: "bold",
    color: BRAND.colors.primary,
    marginBottom: 4,
  },
  subText: {
    fontSize: 8.5,
    color: "#475569",
    marginBottom: 2,
  },
  metaRight: {
    width: "40%",
    alignItems: "flex-end",
    textAlign: "right",
  },
  receiptTitle: {
    fontSize: 14,
    fontFamily: "NotoSansEthiopic",
    fontWeight: "bold",
    color: BRAND.colors.primary,
    marginBottom: 4,
    textAlign: "right",
  },
  receiptMeta: {
    fontSize: 8.5,
    color: "#475569",
    marginBottom: 2,
    textAlign: "right",
  },
  grid: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "#f8fafc",
    padding: 8,
    borderRadius: 4,
    marginBottom: 16,
  },
  col: {
    width: "48%",
  },
  colTitle: {
    fontSize: 9,
    fontFamily: "NotoSansEthiopic",
    fontWeight: "bold",
    color: "#334155",
    marginBottom: 3,
  },
  table: {
    width: "100%",
    marginBottom: 16,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderTopWidth: 0.75,
    borderTopColor: "#cbd5e1",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingVertical: 5.5,
    paddingHorizontal: 4,
    fontFamily: "NotoSansEthiopic",
    fontWeight: "bold",
    fontSize: 8.5,
    color: "#334155",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#e2e8f0",
    paddingVertical: 5,
    paddingHorizontal: 4,
    fontSize: 8.5,
  },
  tableRowAlt: {
    backgroundColor: "#f8fafc",
  },
  tableCell: {
    paddingHorizontal: 4,
  },
  totalsSection: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginBottom: 16,
  },
  totalsBox: {
    width: "45%",
    borderTopWidth: 1,
    borderTopColor: BRAND.colors.primary,
    paddingTop: 6,
  },
  totalLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  grandTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#cbd5e1",
    paddingTop: 4,
    marginTop: 2,
    fontFamily: "NotoSansEthiopic",
    fontWeight: "bold",
    fontSize: 11,
    color: BRAND.colors.primary,
  },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 32,
    right: 32,
    borderTopWidth: 0.5,
    borderTopColor: "#cbd5e1",
    paddingTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: "#64748b",
  },
});

export interface SalePdfProps {
  calendarPref?: "ETHIOPIAN" | "GREGORIAN";
  sale: {
    receiptNo: string;
    soldAt: Date;
    companyName: string;
    logoUrl?: string | null;
    tin: string;
    vatRegistrationNo?: string | null;
    receiptFooter?: string | null;
    warehouse: {
      name: string;
      code: string;
      phone: string | null;
      streetAddress: string | null;
      region: string;
    };
    soldByName: string;
    subtotal: string;
    vatAmount: string;
    total: string;
    amountPaid: string;
    amountDue: string;
    items: Array<{
      productName: string;
      unitName: string;
      quantity: number;
      unitPrice: string;
      lineTotal: string;
      batchNumber?: string | null;
      expiryDate?: Date | string | null;
    }>;
    payments: Array<{
      method: string;
      amount: string;
      reference?: string | null;
    }>;
    customerName?: string | null;
    fiscalReceiptNumber?: string | null;
  };
}

export function SalePdfDocument({
  sale,
  calendarPref = "ETHIOPIAN",
}: SalePdfProps) {
  const ethiopianDate = formatEatDateTime(new Date(sale.soldAt), true, {
    calendar: "ETHIOPIAN",
  });
  const gregDate = formatEatDateTime(new Date(sale.soldAt), true, {
    calendar: "GREGORIAN",
  });
  const primaryDate =
    calendarPref === "ETHIOPIAN" ? ethiopianDate : gregDate;
  const secondaryDate =
    calendarPref === "ETHIOPIAN" ? gregDate : ethiopianDate;
  const primaryCalendarLabel = calendarPref === "ETHIOPIAN" ? "E.C." : "G.C.";
  const secondaryCalendarLabel =
    calendarPref === "ETHIOPIAN" ? "G.C." : "E.C.";

  const safeLogoUrl = sanitizePdfLogoUrl(sale.logoUrl);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            {safeLogoUrl ? (
              <Image
                src={safeLogoUrl}
                style={styles.headerLogo}
              />
            ) : null}
            <View style={safeLogoUrl ? styles.headerLeftDetails : styles.headerLeftDetailsNoLogo}>
              <Text style={styles.orgTitle}>{sale.companyName}</Text>
              <Text style={styles.subText}>
                Warehouse: {sale.warehouse.name} ({sale.warehouse.code})
              </Text>
              <Text style={styles.subText}>TIN: {sale.tin}</Text>
              {sale.vatRegistrationNo && (
                <Text style={styles.subText}>VAT Reg #: {sale.vatRegistrationNo}</Text>
              )}
              {sale.warehouse.phone && (
                <Text style={styles.subText}>Tel: {sale.warehouse.phone}</Text>
              )}
            </View>
          </View>
          <View style={styles.metaRight}>
            <Text style={styles.receiptTitle}>SALES INVOICE</Text>
            <Text style={styles.receiptMeta}>Invoice #: {sale.receiptNo}</Text>
            <Text style={styles.receiptMeta}>
              Date ({primaryCalendarLabel}): {primaryDate}
            </Text>
            <Text style={styles.receiptMeta}>
              Date ({secondaryCalendarLabel}): {secondaryDate}
            </Text>
            <Text style={styles.receiptMeta}>Sales Rep: {sale.soldByName}</Text>
            {sale.fiscalReceiptNumber ? (
              <Text style={styles.receiptMeta}>
                Fiscal Receipt #: {sale.fiscalReceiptNumber}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Customer */}
        {sale.customerName && (
          <View style={styles.grid}>
            <View style={styles.col}>
              <Text style={styles.colTitle}>Customer</Text>
              <Text>{sale.customerName}</Text>
            </View>
          </View>
        )}

        {/* Item Table */}
        <View style={styles.table}>
          <View style={styles.tableHeader} fixed>
            <Text style={[styles.tableCell, { width: "8%" }]}>#</Text>
            <Text style={[styles.tableCell, { width: "47%" }]}>Item Description</Text>
            <Text style={[styles.tableCell, { width: "15%" }]}>Unit</Text>
            <Text style={[styles.tableCell, { width: "10%", textAlign: "right" }]}>Qty</Text>
            <Text style={[styles.tableCell, { width: "10%", textAlign: "right" }]}>Price</Text>
            <Text style={[styles.tableCell, { width: "10%", textAlign: "right" }]}>Total</Text>
          </View>
          {sale.items.map((it, idx) => (
            <View
              key={idx}
              style={[styles.tableRow, idx % 2 === 1 ? styles.tableRowAlt : {}]}
              wrap={false}
            >
              <Text style={[styles.tableCell, { width: "8%" }]}>{idx + 1}</Text>
              <View style={[styles.tableCell, { width: "47%" }]}>
                <Text>{it.productName}</Text>
                {it.batchNumber ? (
                  <Text style={{ fontSize: 7, color: "#64748b", marginTop: 1.5 }}>
                    Batch: {it.batchNumber}
                    {it.expiryDate
                      ? ` • Exp: ${formatEatDateTime(new Date(it.expiryDate), false, {
                          calendar: calendarPref,
                        })}`
                      : ""}
                  </Text>
                ) : null}
              </View>
              <Text style={[styles.tableCell, { width: "15%" }]}>{it.unitName}</Text>
              <Text style={[styles.tableCell, { width: "10%", textAlign: "right" }]}>{it.quantity}</Text>
              <Text style={[styles.tableCell, { width: "10%", textAlign: "right" }]}>{it.unitPrice}</Text>
              <Text style={[styles.tableCell, { width: "10%", textAlign: "right" }]}>{it.lineTotal}</Text>
            </View>
          ))}
        </View>

        {/* Totals & Payments */}
        <View style={styles.totalsSection} wrap={false}>
          <View style={styles.totalsBox}>
            <View style={styles.totalLine}>
              <Text>Subtotal (Ex-VAT):</Text>
              <Text>{sale.subtotal} ETB</Text>
            </View>
            <View style={styles.totalLine}>
              <Text>VAT Amount:</Text>
              <Text>{sale.vatAmount} ETB</Text>
            </View>
            <View style={styles.grandTotal}>
              <Text>TOTAL:</Text>
              <Text>{sale.total} ETB</Text>
            </View>

            <View style={{ marginTop: 8, paddingTop: 4, borderTopWidth: 0.5, borderTopColor: "#e2e8f0" }}>
              {sale.payments.map((p, i) => {
                const info = resolvePaymentMethodInfo({
                  method: p.method as PaymentMethod,
                  reference: p.reference,
                });
                return (
                  <View key={i} style={styles.totalLine}>
                    <Text style={{ fontSize: 8, color: "#64748b" }}>
                      Paid via {info.name} {p.reference ? `(${p.reference})` : ""}:
                    </Text>
                    <Text style={{ fontSize: 8 }}>{p.amount} ETB</Text>
                  </View>
                );
              })}
              {Number(sale.amountDue) > 0 && (
                <View style={[styles.totalLine, { color: "#b45309", fontFamily: "NotoSansEthiopic", fontWeight: "bold" }]}>
                  <Text>Credit Amount Due:</Text>
                  <Text>{sale.amountDue} ETB</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer} fixed>
          <Text>{sale.receiptFooter || "Thank you for your purchase!"}</Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}
