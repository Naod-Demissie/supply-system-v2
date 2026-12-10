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
  section: {
    marginBottom: 14,
    backgroundColor: "#f8fafc",
    borderWidth: 0.75,
    borderColor: "#e2e8f0",
    borderRadius: 4,
    padding: 10,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    paddingVertical: 6,
    paddingHorizontal: 4,
    fontWeight: "bold",
    fontSize: 8.5,
    color: "#334155",
    borderTopWidth: 0.75,
    borderTopColor: "#cbd5e1",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 5.5,
    paddingHorizontal: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: "#e2e8f0",
    fontSize: 8.5,
  },
  tableRowAlt: {
    backgroundColor: "#f8fafc",
  },
  colItem: { flex: 3, paddingHorizontal: 4 },
  colUnit: { flex: 1, paddingHorizontal: 4 },
  colQty: { flex: 1, textAlign: "right", paddingHorizontal: 4 },
  colTotal: { flex: 1.2, textAlign: "right", paddingHorizontal: 4 },
  sigRow: { marginTop: 28, flexDirection: "row", justifyContent: "space-between" },
  sigBox: { width: "42%", borderTopWidth: 1, borderTopColor: "#94a3b8", paddingTop: 4 },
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

export interface DeliveryNotePdfProps {
  companyName: string;
  logoUrl?: string | null;
  orderNumber: string;
  orderDate: string;
  warehouseName: string;
  customerName: string;
  customerPhone: string;
  addressText: string;
  paymentMethod: string;
  total: string;
  items: Array<{
    name: string;
    unit: string;
    quantity: number;
    lineTotal: string;
  }>;
}

export function DeliveryNotePdfDocument(props: DeliveryNotePdfProps) {
  const safeLogoUrl = sanitizePdfLogoUrl(props.logoUrl);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {safeLogoUrl ? <Image src={safeLogoUrl} style={styles.headerLogo} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{props.companyName}</Text>
              <Text style={styles.subtitle}>DELIVERY NOTE</Text>
            </View>
          </View>
          <View style={{ alignItems: "flex-end", width: "40%" }}>
            <Text style={{ fontWeight: "bold", color: BRAND.colors.primary }}>
              Order: {props.orderNumber}
            </Text>
            <Text style={styles.subtitle}>Date: {props.orderDate}</Text>
            <Text style={styles.subtitle}>Warehouse: {props.warehouseName}</Text>
          </View>
        </View>

        <View style={styles.section} wrap={false}>
          <Text style={{ fontWeight: "bold", marginBottom: 4 }}>Deliver To:</Text>
          <Text>{props.customerName}</Text>
          <Text>{props.customerPhone}</Text>
          <Text>{props.addressText}</Text>
          <Text style={{ marginTop: 4 }}>Payment: {props.paymentMethod}</Text>
        </View>

        <View style={styles.tableHeader} fixed>
          <Text style={styles.colItem}>Product</Text>
          <Text style={styles.colUnit}>Unit</Text>
          <Text style={styles.colQty}>Qty</Text>
          <Text style={styles.colTotal}>Amount (ETB)</Text>
        </View>
        {props.items.map((item, idx) => (
          <View
            key={idx}
            style={[styles.tableRow, idx % 2 === 1 ? styles.tableRowAlt : {}]}
            wrap={false}
          >
            <Text style={styles.colItem}>{item.name}</Text>
            <Text style={styles.colUnit}>{item.unit}</Text>
            <Text style={styles.colQty}>{item.quantity}</Text>
            <Text style={styles.colTotal}>{item.lineTotal}</Text>
          </View>
        ))}

        <View style={{ marginTop: 12, alignItems: "flex-end" }} wrap={false}>
          <Text style={{ fontSize: 11.5, fontWeight: "bold", color: BRAND.colors.primary }}>
            Total: {props.total} ETB
          </Text>
        </View>

        <View style={styles.sigRow} wrap={false}>
          <View style={styles.sigBox}>
            <Text style={{ fontSize: 8.5 }}>Dispatched By (Signature)</Text>
          </View>
          <View style={styles.sigBox}>
            <Text style={{ fontSize: 8.5 }}>Received By Customer (Signature &amp; Date)</Text>
          </View>
        </View>

        <View style={styles.footer} fixed>
          <Text>{props.companyName} — Delivery Note</Text>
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
