import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { registerEthiopicPdfFonts } from "@/lib/pdf/fonts";
import { BRAND } from "@/config/brand";

registerEthiopicPdfFonts();

const styles = StyleSheet.create({
  page: {
    padding: 36,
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
    paddingBottom: 12,
    marginBottom: 14,
  },
  orgTitle: {
    fontSize: 15,
    fontFamily: "NotoSansEthiopic",
    fontWeight: "bold",
    color: BRAND.colors.primary,
    marginBottom: 3,
  },
  subText: {
    fontSize: 8.5,
    color: "#475569",
    marginBottom: 2,
  },
  docTitle: {
    fontSize: 13,
    fontFamily: "NotoSansEthiopic",
    fontWeight: "bold",
    color: BRAND.colors.primary,
    textAlign: "right",
    marginBottom: 4,
  },
  docMeta: {
    fontSize: 8.5,
    color: "#475569",
    textAlign: "right",
    marginBottom: 2,
  },
  metaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: "#f8fafc",
    padding: 10,
    borderRadius: 4,
    marginBottom: 14,
    gap: 8,
  },
  metaCell: {
    width: "48%",
  },
  metaLabel: {
    fontSize: 7.5,
    color: "#64748b",
    textTransform: "uppercase",
  },
  metaValue: {
    fontSize: 9,
    fontWeight: "bold",
    color: "#0f172a",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingVertical: 6,
    paddingHorizontal: 6,
    fontWeight: "bold",
    fontSize: 8,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#e2e8f0",
    paddingVertical: 6,
    paddingHorizontal: 6,
    fontSize: 8.5,
  },
  summaryBox: {
    marginTop: 14,
    alignItems: "flex-end",
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "42%",
    paddingVertical: 3,
  },
  footer: {
    marginTop: 28,
    borderTopWidth: 0.5,
    borderTopColor: "#cbd5e1",
    paddingTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
    color: "#64748b",
  },
  signaturesSection: {
    marginTop: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 16,
  },
  signatureBox: {
    flex: 1,
    borderTopWidth: 0.5,
    borderTopColor: "#94a3b8",
    paddingTop: 6,
  },
  signatureRole: {
    fontSize: 8,
    fontWeight: "bold",
    color: "#0f172a",
    marginBottom: 4,
  },
  signatureMeta: {
    fontSize: 7.5,
    color: "#475569",
    marginBottom: 14,
  },
  signatureLine: {
    fontSize: 7.5,
    color: "#64748b",
    borderTopWidth: 0.5,
    borderTopColor: "#cbd5e1",
    paddingTop: 3,
  },
});

export interface PdfColumn {
  label: string;
  width: string;
  align?: "left" | "right";
}

export interface PdfSignatureBlock {
  role: string;
  name?: string | null;
  date?: Date | string | null;
}

export interface StandardDocumentPdfProps {
  title: string;
  docNumber: string;
  date: Date;
  companyName: string;
  companyTin?: string | null;
  companyPhone?: string | null;
  calendarPref?: "ETHIOPIAN" | "GREGORIAN";
  meta: Array<{ label: string; value: string }>;
  columns: PdfColumn[];
  rows: string[][];
  summary?: Array<{ label: string; value: string }>;
  notes?: string | null;
  footerText?: string | null;
  signatures?: PdfSignatureBlock[];
}

export function StandardDocumentPdf({
  title,
  docNumber,
  date,
  companyName,
  companyTin,
  companyPhone,
  calendarPref = "ETHIOPIAN",
  meta,
  columns,
  rows,
  summary,
  notes,
  footerText,
  signatures,
}: StandardDocumentPdfProps) {
  const primaryDate = formatDateOnly(date, { calendar: calendarPref, style: "short" });
  const secondaryCal = calendarPref === "ETHIOPIAN" ? "GREGORIAN" : "ETHIOPIAN";
  const secondaryDate = formatDateOnly(date, { calendar: secondaryCal, style: "short" });

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.headerRow}>
          <View style={{ width: "56%" }}>
            <Text style={styles.orgTitle}>{companyName}</Text>
            {companyTin ? <Text style={styles.subText}>TIN: {companyTin}</Text> : null}
            {companyPhone ? <Text style={styles.subText}>Phone: {companyPhone}</Text> : null}
          </View>
          <View style={{ width: "42%" }}>
            <Text style={styles.docTitle}>{title}</Text>
            <Text style={styles.docMeta}>No: {docNumber}</Text>
            <Text style={styles.docMeta}>
              Date ({calendarPref === "ETHIOPIAN" ? "E.C." : "G.C."}): {primaryDate}
            </Text>
            <Text style={styles.docMeta}>
              Date ({secondaryCal === "ETHIOPIAN" ? "E.C." : "G.C."}): {secondaryDate}
            </Text>
          </View>
        </View>

        <View style={styles.metaGrid}>
          {meta.map((m, idx) => (
            <View key={idx} style={styles.metaCell}>
              <Text style={styles.metaLabel}>{m.label}</Text>
              <Text style={styles.metaValue}>{m.value}</Text>
            </View>
          ))}
        </View>

        <View style={styles.tableHeader}>
          {columns.map((col, idx) => (
            <Text
              key={idx}
              style={{ width: col.width, textAlign: col.align ?? "left" }}
            >
              {col.label}
            </Text>
          ))}
        </View>

        {rows.map((row, rIdx) => (
          <View key={rIdx} style={styles.tableRow}>
            {columns.map((col, cIdx) => (
              <Text
                key={cIdx}
                style={{ width: col.width, textAlign: col.align ?? "left" }}
              >
                {row[cIdx] ?? ""}
              </Text>
            ))}
          </View>
        ))}

        {summary && summary.length > 0 ? (
          <View style={styles.summaryBox}>
            {summary.map((s, idx) => (
              <View key={idx} style={styles.summaryRow}>
                <Text style={{ fontWeight: "bold" }}>{s.label}</Text>
                <Text style={{ fontWeight: "bold" }}>{s.value}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {notes ? (
          <View style={{ marginTop: 14 }}>
            <Text style={styles.metaLabel}>Notes</Text>
            <Text style={styles.subText}>{notes}</Text>
          </View>
        ) : null}

        {signatures && signatures.length > 0 ? (
          <View style={styles.signaturesSection}>
            {signatures.map((sig, idx) => (
              <View key={idx} style={styles.signatureBox}>
                <Text style={styles.signatureRole}>{sig.role}</Text>
                <Text style={styles.signatureMeta}>
                  Name: {sig.name || "____________________"}
                </Text>
                <Text style={styles.signatureLine}>
                  Signature: __________________   Date:{" "}
                  {sig.date
                    ? formatDateOnly(sig.date, {
                        calendar: calendarPref,
                        style: "short",
                      })
                    : "____________"}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.footer}>
          <Text>{footerText || `${companyName} — Official Document`}</Text>
          {(!signatures || signatures.length === 0) && (
            <Text>Authorized Signature: ______________________</Text>
          )}
        </View>
      </Page>
    </Document>
  );
}
