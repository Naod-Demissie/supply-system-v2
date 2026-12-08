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
  box: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    padding: 10,
    marginBottom: 14,
    borderRadius: 4,
  },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
});

export interface PaymentReceiptPdfProps {
  companyName: string;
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
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>{props.companyName}</Text>
            <Text style={styles.subtitle}>CUSTOMER PAYMENT RECEIPT</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontWeight: "bold" }}>Receipt #: {props.receiptNumber}</Text>
            <Text style={styles.subtitle}>Date: {props.date}</Text>
          </View>
        </View>

        <View style={styles.box}>
          <View style={styles.row}>
            <Text>Received From:</Text>
            <Text style={{ fontWeight: "bold" }}>{props.customerName}</Text>
          </View>
          <View style={styles.row}>
            <Text>Phone:</Text>
            <Text>{props.customerPhone}</Text>
          </View>
          <View style={styles.row}>
            <Text>Payment Method:</Text>
            <Text>{props.method}</Text>
          </View>
          {props.reference && (
            <View style={styles.row}>
              <Text>Reference:</Text>
              <Text>{props.reference}</Text>
            </View>
          )}
          <View style={styles.row}>
            <Text>Amount Received:</Text>
            <Text style={{ fontSize: 13, fontWeight: "bold" }}>{props.amount} ETB</Text>
          </View>
          <View style={styles.row}>
            <Text>Remaining Balance:</Text>
            <Text>{props.remainingBalance} ETB</Text>
          </View>
        </View>

        <Text style={{ marginTop: 24 }}>Received By: {props.receivedBy}</Text>
      </Page>
    </Document>
  );
}
