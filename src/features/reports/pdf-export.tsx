import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { formatEthiopian } from "@/lib/calendar/ethiopian";

const styles = StyleSheet.create({
  page: {
    padding: 30,
    fontSize: 9,
    fontFamily: "Helvetica",
    color: "#1e293b",
    lineHeight: 1.3,
  },
  header: {
    marginBottom: 16,
    borderBottomWidth: 1.5,
    borderBottomColor: "#0f766e",
    paddingBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  titleCol: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    color: "#0f766e",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 9,
    color: "#64748b",
  },
  metaCol: {
    alignItems: "flex-end",
  },
  metaText: {
    fontSize: 8.5,
    color: "#475569",
    marginBottom: 2,
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 4,
    padding: 8,
    marginBottom: 14,
    gap: 12,
  },
  summaryBox: {
    marginRight: 16,
  },
  summaryLabel: {
    fontSize: 8,
    color: "#64748b",
    textTransform: "uppercase",
  },
  summaryValue: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    marginTop: 2,
  },
  table: {
    width: "100%",
    marginBottom: 16,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#0f766e",
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  tableHeaderCol: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    color: "#ffffff",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  tableRowAlt: {
    backgroundColor: "#f8fafc",
  },
  tableCell: {
    fontSize: 8,
    color: "#334155",
  },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 30,
    right: 30,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    paddingTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: "#94a3b8",
  },
});

export interface GenericReportPdfProps {
  title: string;
  subtitle?: string;
  generatedAt: Date;
  summary: Array<{ label: string; value: string }>;
  columns: Array<{ header: string; width: string; align?: "left" | "right" | "center" }>;
  rows: Array<Array<string>>;
}

export function ReportPdfDocument({
  title,
  subtitle,
  generatedAt,
  summary,
  columns,
  rows,
}: GenericReportPdfProps) {
  const gDate = generatedAt.toISOString().slice(0, 10);
  const ethDate = formatEthiopian(generatedAt);

  return (
    <Document>
      <Page size="A4" orientation="landscape" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.titleCol}>
            <Text style={styles.title}>{title}</Text>
            {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
          </View>
          <View style={styles.metaCol}>
            <Text style={styles.metaText}>Generated: {gDate}</Text>
            <Text style={styles.metaText}>Ethiopian: {ethDate}</Text>
          </View>
        </View>

        {/* Summary KPIs */}
        {summary.length > 0 && (
          <View style={styles.summaryGrid}>
            {summary.map((s, i) => (
              <View key={i} style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>{s.label}</Text>
                <Text style={styles.summaryValue}>{s.value}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Data Table */}
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            {columns.map((col, idx) => (
              <Text
                key={idx}
                style={[
                  styles.tableHeaderCol,
                  { width: col.width, textAlign: col.align || "left" },
                ]}
              >
                {col.header}
              </Text>
            ))}
          </View>

          {rows.map((row, rIdx) => (
            <View
              key={rIdx}
              style={[
                styles.tableRow,
                rIdx % 2 === 1 ? styles.tableRowAlt : {},
              ]}
            >
              {row.map((cell, cIdx) => {
                const col = columns[cIdx];
                return (
                  <Text
                    key={cIdx}
                    style={[
                      styles.tableCell,
                      { width: col.width, textAlign: col?.align || "left" },
                    ]}
                  >
                    {cell}
                  </Text>
                );
              })}
            </View>
          ))}
        </View>

        {/* Footer */}
        <View style={styles.footer} fixed>
          <Text>Retail Pharmacy Management System — Confidential Report</Text>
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
