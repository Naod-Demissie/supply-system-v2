import React from "react";
import { Document, Page, Text, View, StyleSheet, Image } from "@react-pdf/renderer";
import { formatDateOnly } from "@/lib/calendar/date-utils";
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
    paddingBottom: 12,
    marginBottom: 14,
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
  headerLeftDetails: {
    flex: 1,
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
    marginBottom: 1.5,
  },
  headerRight: {
    width: "40%",
    alignItems: "flex-end",
  },
  docTitle: {
    fontSize: 12.5,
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
    marginBottom: 1.5,
  },
  metaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: "#f8fafc",
    borderWidth: 0.75,
    borderColor: "#e2e8f0",
    padding: 10,
    borderRadius: 4,
    marginBottom: 14,
  },
  metaCell: {
    width: "50%",
    paddingRight: 10,
    marginBottom: 6,
  },
  metaLabel: {
    fontSize: 7.5,
    color: "#64748b",
    textTransform: "uppercase",
    marginBottom: 1,
  },
  metaValue: {
    fontSize: 9,
    fontWeight: "bold",
    color: "#0f172a",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderTopWidth: 0.75,
    borderTopColor: "#cbd5e1",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingVertical: 6,
    paddingHorizontal: 4,
    fontWeight: "bold",
    fontSize: 8,
    color: "#334155",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#e2e8f0",
    paddingVertical: 5.5,
    paddingHorizontal: 4,
    fontSize: 8.5,
  },
  tableRowAlt: {
    backgroundColor: "#f8fafc",
  },
  tableCell: {
    paddingHorizontal: 4,
  },
  summaryBox: {
    marginTop: 14,
    alignItems: "flex-end",
  },
  summaryCard: {
    width: "46%",
    borderTopWidth: 1.5,
    borderTopColor: BRAND.colors.primary,
    backgroundColor: "#f8fafc",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3,
    fontSize: 8.5,
    color: "#334155",
  },
  summaryRowTotal: {
    borderTopWidth: 0.75,
    borderTopColor: "#cbd5e1",
    marginTop: 3,
    paddingTop: 5,
    fontSize: 10,
    fontWeight: "bold",
    color: BRAND.colors.primary,
  },
  notesBox: {
    marginTop: 14,
    padding: 8,
    backgroundColor: "#f8fafc",
    borderLeftWidth: 2,
    borderLeftColor: "#cbd5e1",
  },
  signaturesSection: {
    marginTop: 22,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 14,
  },
  signatureBox: {
    flex: 1,
    borderWidth: 0.5,
    borderColor: "#e2e8f0",
    borderRadius: 4,
    padding: 8,
  },
  signatureRole: {
    fontSize: 8,
    fontWeight: "bold",
    color: "#0f172a",
    marginBottom: 3,
  },
  signatureMeta: {
    fontSize: 7.5,
    color: "#475569",
    marginBottom: 14,
  },
  signatureLineRule: {
    borderBottomWidth: 0.75,
    borderBottomColor: "#94a3b8",
    marginBottom: 3,
  },
  signatureCaption: {
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7,
    color: "#64748b",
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
  logoUrl?: string | null;
  companyTin?: string | null;
  vatRegistrationNo?: string | null;
  companyPhone?: string | null;
  companyAddress?: string | null;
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
  logoUrl,
  companyTin,
  vatRegistrationNo,
  companyPhone,
  companyAddress,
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
  const safeLogoUrl = sanitizePdfLogoUrl(logoUrl);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            {safeLogoUrl ? <Image src={safeLogoUrl} style={styles.headerLogo} /> : null}
            <View style={styles.headerLeftDetails}>
              <Text style={styles.orgTitle}>{companyName}</Text>
              {companyTin ? <Text style={styles.subText}>TIN: {companyTin}</Text> : null}
              {vatRegistrationNo ? (
                <Text style={styles.subText}>VAT Reg #: {vatRegistrationNo}</Text>
              ) : null}
              {companyPhone ? <Text style={styles.subText}>Phone: {companyPhone}</Text> : null}
              {companyAddress ? <Text style={styles.subText}>{companyAddress}</Text> : null}
            </View>
          </View>
          <View style={styles.headerRight}>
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

        {meta.length > 0 ? (
          <View style={styles.metaGrid}>
            {meta.map((m, idx) => (
              <View key={idx} style={styles.metaCell} wrap={false}>
                <Text style={styles.metaLabel}>{m.label}</Text>
                <Text style={styles.metaValue}>{m.value}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.tableHeader} fixed>
          {columns.map((col, idx) => (
            <Text
              key={idx}
              style={[
                styles.tableCell,
                { width: col.width, textAlign: col.align ?? "left" },
              ]}
            >
              {col.label}
            </Text>
          ))}
        </View>

        {rows.map((row, rIdx) => (
          <View
            key={rIdx}
            style={[styles.tableRow, rIdx % 2 === 1 ? styles.tableRowAlt : {}]}
            wrap={false}
          >
            {columns.map((col, cIdx) => (
              <Text
                key={cIdx}
                style={[
                  styles.tableCell,
                  { width: col.width, textAlign: col.align ?? "left" },
                ]}
              >
                {row[cIdx] ?? ""}
              </Text>
            ))}
          </View>
        ))}

        {summary && summary.length > 0 ? (
          <View style={styles.summaryBox} wrap={false}>
            <View style={styles.summaryCard}>
              {summary.map((s, idx) => {
                const isLast = idx === summary.length - 1;
                return (
                  <View
                    key={idx}
                    style={[styles.summaryRow, isLast ? styles.summaryRowTotal : {}]}
                  >
                    <Text style={{ fontWeight: "bold" }}>{s.label}</Text>
                    <Text style={{ fontWeight: "bold" }}>{s.value}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {notes ? (
          <View style={styles.notesBox} wrap={false}>
            <Text style={styles.metaLabel}>Notes</Text>
            <Text style={styles.subText}>{notes}</Text>
          </View>
        ) : null}

        {signatures && signatures.length > 0 ? (
          <View style={styles.signaturesSection} wrap={false}>
            {signatures.map((sig, idx) => (
              <View key={idx} style={styles.signatureBox}>
                <Text style={styles.signatureRole}>{sig.role}</Text>
                <Text style={styles.signatureMeta}>
                  Name: {sig.name || "—"}
                </Text>
                <View style={styles.signatureLineRule} />
                <View style={styles.signatureCaption}>
                  <Text>Signature</Text>
                  <Text>
                    Date:{" "}
                    {sig.date
                      ? formatDateOnly(sig.date, {
                          calendar: calendarPref,
                          style: "short",
                        })
                      : "____/____/____"}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.footer} fixed>
          <Text>{footerText || `${companyName} — Official Document`}</Text>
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
