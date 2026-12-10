import React from "react";
import { Document, Page, Text, View, StyleSheet, Image } from "@react-pdf/renderer";
import { BRAND } from "@/config/brand";
import { registerEthiopicPdfFonts, sanitizePdfLogoUrl } from "@/lib/pdf/fonts";

registerEthiopicPdfFonts();

const styles = StyleSheet.create({
  page: {
    paddingTop: 32,
    paddingHorizontal: 32,
    paddingBottom: 56,
    fontSize: 9.5,
    fontFamily: "NotoSansEthiopic",
    color: "#1e293b",
    lineHeight: 1.4,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottomWidth: 1.5,
    borderBottomColor: BRAND.colors.primary,
    paddingBottom: 12,
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "flex-start",
    width: "58%",
  },
  headerLogo: {
    width: 46,
    height: 46,
    objectFit: "contain",
    borderRadius: 4,
    marginRight: 10,
  },
  title: { fontSize: 16, fontWeight: "bold", color: BRAND.colors.primary },
  subtitle: { fontSize: 9, color: "#475569", marginTop: 2 },
  box: {
    borderWidth: 0.75,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
    padding: 12,
    marginBottom: 16,
    borderRadius: 4,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
    borderBottomWidth: 0.5,
    borderBottomColor: "#e2e8f0",
  },
  rowLast: {
    borderBottomWidth: 0,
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

export interface PaymentReceiptPdfProps {
  companyName: string;
  logoUrl?: string | null;
  receiptNumber: string;
  date: string;
  customerName: string;
  customerPhone: string;
  amount: string;
  method: string;
  reference?: string | null;
  receivedBy: string;
  remainingBalance: string;
}

export function PaymentReceiptPdfDocument(props: PaymentReceiptPdfProps) {
  const safeLogoUrl = sanitizePdfLogoUrl(props.logoUrl);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {safeLogoUrl ? <Image src={safeLogoUrl} style={styles.headerLogo} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{props.companyName}</Text>
              <Text style={styles.subtitle}>CUSTOMER PAYMENT RECEIPT</Text>
            </View>
          </View>
          <View style={{ alignItems: "flex-end", width: "40%" }}>
            <Text style={{ fontWeight: "bold", color: BRAND.colors.primary }}>
              Receipt #: {props.receiptNumber}
            </Text>
            <Text style={styles.subtitle}>Date: {props.date}</Text>
          </View>
        </View>

        <View style={styles.box} wrap={false}>
          <View style={styles.row}>
            <Text style={{ color: "#475569" }}>Received From:</Text>
            <Text style={{ fontWeight: "bold" }}>{props.customerName}</Text>
          </View>
          <View style={styles.row}>
            <Text style={{ color: "#475569" }}>Phone:</Text>
            <Text>{props.customerPhone}</Text>
          </View>
          <View style={styles.row}>
            <Text style={{ color: "#475569" }}>Payment Method:</Text>
            <Text>{props.method}</Text>
          </View>
          {props.reference && (
            <View style={styles.row}>
              <Text style={{ color: "#475569" }}>Reference:</Text>
              <Text>{props.reference}</Text>
            </View>
          )}
          <View style={styles.row}>
            <Text style={{ fontWeight: "bold" }}>Amount Received:</Text>
            <Text style={{ fontSize: 12, fontWeight: "bold", color: BRAND.colors.primary }}>
              {props.amount} ETB
            </Text>
          </View>
          <View style={[styles.row, styles.rowLast]}>
            <Text style={{ color: "#475569" }}>Remaining Balance:</Text>
            <Text style={{ fontWeight: "bold" }}>{props.remainingBalance} ETB</Text>
          </View>
        </View>

        <Text style={{ marginTop: 16, fontSize: 9, color: "#475569" }}>
          Received By: {props.receivedBy}
        </Text>

        <View style={styles.footer} fixed>
          <Text>{props.companyName} — Payment Receipt</Text>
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
