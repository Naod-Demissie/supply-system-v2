import React from "react";
import { Document, Page, Text, View, StyleSheet, Image } from "@react-pdf/renderer";
import { formatEthiopian } from "@/lib/calendar/ethiopian";
import { BRAND } from "@/config/brand";
import { registerEthiopicPdfFonts, sanitizePdfLogoUrl } from "@/lib/pdf/fonts";

registerEthiopicPdfFonts();

const styles = StyleSheet.create({
  page: {
    paddingTop: 30,
    paddingHorizontal: 30,
    paddingBottom: 52,
    fontSize: 9,
    fontFamily: "NotoSansEthiopic",
    color: "#1e293b",
    lineHeight: 1.3,
  },
  header: {
    marginBottom: 14,
    borderBottomWidth: 1.5,
    borderBottomColor: BRAND.colors.primary,
    paddingBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "flex-start",
    flex: 1,
    paddingRight: 12,
  },
  headerLogo: {
    width: 42,
    height: 42,
    objectFit: "contain",
    borderRadius: 4,
    marginRight: 10,
  },
  titleCol: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontFamily: "NotoSansEthiopic",
    fontWeight: "bold",
    color: BRAND.colors.primary,
    marginBottom: 3,
  },
  subtitle: {
    fontSize: 8.5,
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
    borderWidth: 0.75,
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
    fontSize: 7.5,
    color: "#64748b",
    textTransform: "uppercase",
  },
  summaryValue: {
    fontSize: 10.5,
    fontFamily: "NotoSansEthiopic",
    fontWeight: "bold",
    color: "#0f172a",
    marginTop: 2,
  },
  table: {
    width: "100%",
    marginBottom: 16,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: BRAND.colors.primary,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    paddingVertical: 5.5,
    paddingHorizontal: 4,
  },
  tableHeaderCol: {
    fontFamily: "NotoSansEthiopic",
    fontWeight: "bold",
    fontSize: 8,
    color: "#ffffff",
    paddingHorizontal: 4,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#e2e8f0",
    paddingVertical: 4.5,
    paddingHorizontal: 4,
  },
  tableRowAlt: {
    backgroundColor: "#f8fafc",
  },
  tableCell: {
    fontSize: 8,
    color: "#334155",
    paddingHorizontal: 4,
  },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 30,
    right: 30,
    borderTopWidth: 0.5,
    borderTopColor: "#cbd5e1",
    paddingTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: "#64748b",
  },
});

export interface GenericReportPdfProps {
  title: string;
  subtitle?: string;
  companyName?: string;
  logoUrl?: string | null;
  generatedAt: Date;
  summary: Array<{ label: string; value: string }>;
  columns: Array<{ header: string; width: string; align?: "left" | "right" | "center" }>;
  rows: Array<Array<string>>;
}

export function ReportPdfDocument({
  title,
  subtitle,
  companyName,
  logoUrl,
  generatedAt,
  summary,
  columns,
  rows,
}: GenericReportPdfProps) {
  const gDate = generatedAt.toISOString().slice(0, 10);
  const ethDate = formatEthiopian(generatedAt);
  const safeLogoUrl = sanitizePdfLogoUrl(logoUrl);

  return (
    <Document>
      <Page size="A4" orientation="landscape" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {safeLogoUrl ? <Image src={safeLogoUrl} style={styles.headerLogo} /> : null}
            <View style={styles.titleCol}>
              {companyName ? (
                <Text style={{ fontSize: 9, fontWeight: "bold", color: "#475569", marginBottom: 2 }}>
                  {companyName}
                </Text>
              ) : null}
              <Text style={styles.title}>{title}</Text>
              {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
            </View>
          </View>
          <View style={styles.metaCol}>
            <Text style={styles.metaText}>Generated: {gDate}</Text>
            <Text style={styles.metaText}>Ethiopian: {ethDate}</Text>
          </View>
        </View>

        {/* Summary KPIs */}
        {summary.length > 0 && (
          <View style={styles.summaryGrid} wrap={false}>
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
          <View style={styles.tableHeader} fixed>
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
              wrap={false}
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
          <Text>{companyName || BRAND.name} — Confidential Report</Text>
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
