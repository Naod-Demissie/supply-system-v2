import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 10, fontFamily: "Helvetica" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
    paddingBottom: 12,
    marginBottom: 16,
  },
  title: { fontSize: 18, fontWeight: "bold", color: "#C8372D" },
  subtitle: { fontSize: 10, color: "#4b5563", marginTop: 2 },
  section: { marginBottom: 14 },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f3f4f6",
    padding: 6,
    fontWeight: "bold",
    borderBottomWidth: 1,
    borderBottomColor: "#d1d5db",
  },
  tableRow: {
    flexDirection: "row",
    padding: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  colItem: { flex: 3 },
  colUnit: { flex: 1 },
  colQty: { flex: 1, textAlign: "right" },
  colTotal: { flex: 1.2, textAlign: "right" },
  footer: { marginTop: 28, flexDirection: "row", justifyContent: "space-between" },
  sigBox: { width: "42%", borderTopWidth: 1, borderTopColor: "#9ca3af", paddingTop: 4 },
});

export interface DeliveryNotePdfProps {
  companyName: string;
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
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>{props.companyName}</Text>
            <Text style={styles.subtitle}>DELIVERY NOTE</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontWeight: "bold" }}>Order: {props.orderNumber}</Text>
            <Text style={styles.subtitle}>Date: {props.orderDate}</Text>
            <Text style={styles.subtitle}>Warehouse: {props.warehouseName}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={{ fontWeight: "bold", marginBottom: 4 }}>Deliver To:</Text>
          <Text>{props.customerName}</Text>
          <Text>{props.customerPhone}</Text>
          <Text>{props.addressText}</Text>
          <Text style={{ marginTop: 4 }}>Payment: {props.paymentMethod}</Text>
        </View>

        <View style={styles.tableHeader}>
          <Text style={styles.colItem}>Product</Text>
          <Text style={styles.colUnit}>Unit</Text>
          <Text style={styles.colQty}>Qty</Text>
          <Text style={styles.colTotal}>Amount (ETB)</Text>
        </View>
        {props.items.map((item, idx) => (
          <View key={idx} style={styles.tableRow}>
            <Text style={styles.colItem}>{item.name}</Text>
            <Text style={styles.colUnit}>{item.unit}</Text>
            <Text style={styles.colQty}>{item.quantity}</Text>
            <Text style={styles.colTotal}>{item.lineTotal}</Text>
          </View>
        ))}

        <View style={{ marginTop: 12, alignItems: "flex-end" }}>
          <Text style={{ fontSize: 12, fontWeight: "bold" }}>
            Total: {props.total} ETB
          </Text>
        </View>

        <View style={styles.footer}>
          <View style={styles.sigBox}>
            <Text>Dispatched By (Signature)</Text>
          </View>
          <View style={styles.sigBox}>
            <Text>Received By Customer (Signature &amp; Date)</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}
