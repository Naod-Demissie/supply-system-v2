import React from "react";
import { Document, Page, Text, View, StyleSheet, Image } from "@react-pdf/renderer";
import { registerEthiopicPdfFonts, sanitizePdfLogoUrl } from "@/lib/pdf/fonts";
import { BRAND } from "@/config/brand";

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
  docTitle: {
    fontSize: 14,
    fontFamily: "NotoSansEthiopic",
    fontWeight: "bold",
    color: BRAND.colors.primary,
    marginBottom: 4,
    textAlign: "right",
  },
  docMeta: {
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
    marginBottom: 14,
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
  sectionTitle: {
    fontSize: 9.5,
    fontWeight: "bold",
    color: "#0f172a",
    marginBottom: 5,
    marginTop: 6,
  },
  table: {
    width: "100%",
    marginBottom: 12,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderTopWidth: 0.75,
    borderTopColor: "#cbd5e1",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingVertical: 5,
    paddingHorizontal: 4,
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
  emptyRow: {
    paddingVertical: 6,
    paddingHorizontal: 6,
    fontSize: 8.5,
    color: "#64748b",
    borderBottomWidth: 0.5,
    borderBottomColor: "#e2e8f0",
  },
  totalsSection: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 6,
    marginBottom: 16,
  },
  totalsBox: {
    width: "52%",
    borderTopWidth: 1.5,
    borderTopColor: BRAND.colors.primary,
    backgroundColor: "#f8fafc",
    padding: 8,
    borderRadius: 4,
  },
  totalLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 3,
    fontSize: 8.5,
  },
  grandTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#cbd5e1",
    paddingTop: 4,
    marginTop: 4,
    fontWeight: "bold",
    fontSize: 10,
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

export interface ReconciliationPdfProps {
  recNumber: string;
  dateStr: string;
  salesRepName: string;
  storeKeeperName?: string | null;
  companyName: string;
  companyLogo?: string | null;
  companyTin?: string | null;
  companyPhone?: string | null;
  footerText?: string | null;
  cashRows: Array<{ number: string; customerName: string; amount: number }>;
  bankRows: Array<{
    bankName: string;
    accountNumber: string;
    amount: number;
  }>;
  creditRows: Array<{
    number: string;
    customerName: string;
    customerPhone: string;
    amount: number;
  }>;
  cashCollected: number;
  bankTotal: number;
  creditCollected: number;
  totalSales: number;
}

export function ReconciliationPdfDocument({
  recNumber,
  dateStr,
  salesRepName,
  storeKeeperName,
  companyName,
  companyLogo,
  companyTin,
  companyPhone,
  footerText,
  cashRows,
  bankRows,
  creditRows,
  cashCollected,
  bankTotal,
  creditCollected,
  totalSales,
}: ReconciliationPdfProps) {
  const totalCollection = cashCollected + bankTotal;
  const totalCashAndCredit = totalCollection + creditCollected;
  const safeLogoUrl = sanitizePdfLogoUrl(companyLogo);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            {safeLogoUrl ? (
              <Image src={safeLogoUrl} style={styles.headerLogo} />
            ) : null}
            <View
              style={
                safeLogoUrl
                  ? styles.headerLeftDetails
                  : styles.headerLeftDetailsNoLogo
              }
            >
              <Text style={styles.orgTitle}>{companyName}</Text>
              {companyTin ? (
                <Text style={styles.subText}>TIN: {companyTin}</Text>
              ) : null}
              {companyPhone ? (
                <Text style={styles.subText}>Tel: {companyPhone}</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.metaRight}>
            <Text style={styles.docTitle}>CASH RECONCILIATION</Text>
            <Text style={styles.docMeta}>Doc No: {recNumber}</Text>
            <Text style={styles.docMeta}>Date: {dateStr}</Text>
          </View>
        </View>

        {/* Metadata Grid */}
        <View style={styles.grid}>
          <View style={styles.col}>
            <Text style={styles.colTitle}>Cash Handover Person (Salesman)</Text>
            <Text style={styles.subText}>Name: {salesRepName}</Text>
          </View>
          <View style={styles.col}>
            <Text style={styles.colTitle}>
              Cash Takeover Person (Store Keeper)
            </Text>
            <Text style={styles.subText}>
              Name: {storeKeeperName || "Warehouse Storekeeper"}
            </Text>
          </View>
        </View>

        {/* Cash Collection Details */}
        <Text style={styles.sectionTitle}>Cash Collection Details</Text>
        <View style={styles.table}>
          <View style={styles.tableHeader} fixed>
            <Text style={[styles.tableCell, { width: "8%" }]}>#</Text>
            <Text style={[styles.tableCell, { width: "28%" }]}>Invoice No.</Text>
            <Text style={[styles.tableCell, { width: "42%" }]}>Customer</Text>
            <Text style={[styles.tableCell, { width: "22%", textAlign: "right" }]}>
              Amount (ETB)
            </Text>
          </View>
          {cashRows.length === 0 ? (
            <Text style={styles.emptyRow}>
              No cash sales recorded for this date.
            </Text>
          ) : (
            cashRows.map((r, i) => (
              <View
                key={r.number + i}
                style={[styles.tableRow, i % 2 === 1 ? styles.tableRowAlt : {}]}
                wrap={false}
              >
                <Text style={[styles.tableCell, { width: "8%" }]}>{i + 1}</Text>
                <Text style={[styles.tableCell, { width: "28%" }]}>{r.number}</Text>
                <Text style={[styles.tableCell, { width: "42%" }]}>{r.customerName}</Text>
                <Text style={[styles.tableCell, { width: "22%", textAlign: "right" }]}>
                  ETB {r.amount.toFixed(2)}
                </Text>
              </View>
            ))
          )}
        </View>

        {/* Bank / Telebirr Transfer Details */}
        <Text style={styles.sectionTitle}>Bank / Telebirr Transfer Details</Text>
        <View style={styles.table}>
          <View style={styles.tableHeader} fixed>
            <Text style={[styles.tableCell, { width: "8%" }]}>No</Text>
            <Text style={[styles.tableCell, { width: "40%" }]}>Bank Name</Text>
            <Text style={[styles.tableCell, { width: "30%" }]}>Account Number</Text>
            <Text style={[styles.tableCell, { width: "22%", textAlign: "right" }]}>
              Amount (ETB)
            </Text>
          </View>
          {bankRows.map((b, i) => (
            <View
              key={b.bankName + i}
              style={[styles.tableRow, i % 2 === 1 ? styles.tableRowAlt : {}]}
              wrap={false}
            >
              <Text style={[styles.tableCell, { width: "8%" }]}>{i + 1}</Text>
              <Text style={[styles.tableCell, { width: "40%" }]}>{b.bankName}</Text>
              <Text style={[styles.tableCell, { width: "30%" }]}>{b.accountNumber}</Text>
              <Text style={[styles.tableCell, { width: "22%", textAlign: "right" }]}>
                ETB {b.amount.toFixed(2)}
              </Text>
            </View>
          ))}
        </View>

        {/* Credit Sales */}
        <Text style={styles.sectionTitle}>Credit Sales</Text>
        <View style={styles.table}>
          <View style={styles.tableHeader} fixed>
            <Text style={[styles.tableCell, { width: "8%" }]}>No</Text>
            <Text style={[styles.tableCell, { width: "32%" }]}>Customer Name</Text>
            <Text style={[styles.tableCell, { width: "22%" }]}>Invoice No.</Text>
            <Text style={[styles.tableCell, { width: "18%" }]}>Phone #</Text>
            <Text style={[styles.tableCell, { width: "20%", textAlign: "right" }]}>
              Amount (ETB)
            </Text>
          </View>
          {creditRows.length === 0 ? (
            <Text style={styles.emptyRow}>
              No credit sales recorded for this date.
            </Text>
          ) : (
            creditRows.map((c, i) => (
              <View
                key={c.number + i}
                style={[styles.tableRow, i % 2 === 1 ? styles.tableRowAlt : {}]}
                wrap={false}
              >
                <Text style={[styles.tableCell, { width: "8%" }]}>{i + 1}</Text>
                <Text style={[styles.tableCell, { width: "32%" }]}>{c.customerName}</Text>
                <Text style={[styles.tableCell, { width: "22%" }]}>{c.number}</Text>
                <Text style={[styles.tableCell, { width: "18%" }]}>{c.customerPhone || "—"}</Text>
                <Text style={[styles.tableCell, { width: "20%", textAlign: "right" }]}>
                  ETB {c.amount.toFixed(2)}
                </Text>
              </View>
            ))
          )}
        </View>

        {/* Summary Totals */}
        <View style={styles.totalsSection} wrap={false}>
          <View style={styles.totalsBox}>
            <View style={styles.totalLine}>
              <Text>Total Cash Collected</Text>
              <Text>ETB {cashCollected.toFixed(2)}</Text>
            </View>
            <View style={styles.totalLine}>
              <Text>Total Bank Transfer</Text>
              <Text>ETB {bankTotal.toFixed(2)}</Text>
            </View>
            <View style={styles.totalLine}>
              <Text>Total Collection (Cash + Bank Transfer)</Text>
              <Text>ETB {totalCollection.toFixed(2)}</Text>
            </View>
            <View style={styles.totalLine}>
              <Text>Total Credit Sales</Text>
              <Text>ETB {creditCollected.toFixed(2)}</Text>
            </View>
            <View style={styles.totalLine}>
              <Text>Total Cash Collection + Credit Sales</Text>
              <Text>ETB {totalCashAndCredit.toFixed(2)}</Text>
            </View>
            <View style={styles.grandTotal}>
              <Text>Total Sales Value</Text>
              <Text>ETB {totalSales.toFixed(2)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.footer} fixed>
          <Text>{footerText || `${companyName} — Cash Reconciliation`}</Text>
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
