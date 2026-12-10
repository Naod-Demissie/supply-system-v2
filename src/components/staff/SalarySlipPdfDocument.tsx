import { Document, Page, StyleSheet, Text, View, Image } from "@react-pdf/renderer";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { BRAND } from "@/config/brand";
import { registerEthiopicPdfFonts, sanitizePdfLogoUrl } from "@/lib/pdf/fonts";

registerEthiopicPdfFonts();

const styles = StyleSheet.create({
  page: {
    paddingTop: 32,
    paddingHorizontal: 32,
    paddingBottom: 56,
    fontSize: 9.5,
    color: "#1e293b",
    fontFamily: "NotoSansEthiopic",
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
    width: "65%",
  },
  headerLogo: {
    width: 44,
    height: 44,
    objectFit: "contain",
    borderRadius: 4,
    marginRight: 10,
  },
  title: { fontSize: 16, fontWeight: "bold", color: BRAND.colors.primary, marginBottom: 3 },
  subtitle: { fontSize: 9, color: "#475569" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 0.5,
    borderBottomColor: "#cbd5e1",
    paddingVertical: 7,
  },
  label: { color: "#475569" },
  value: { fontWeight: "bold" },
  total: {
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1.5,
    borderTopColor: BRAND.colors.primary,
    color: BRAND.colors.primary,
    fontSize: 11,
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

export function SalarySlipPdfDocument({
  data,
  labels,
  companyName,
  logoUrl,
}: {
  companyName?: string;
  logoUrl?: string | null;
  data: {
    employeeName: string;
    employeeNumber: string;
    branchName: string;
    periodStart: Date;
    periodEnd: Date;
    calendar: "ETHIOPIAN" | "GREGORIAN";
    basicSalary: string;
    allowances: string;
    grossPay: string;
    unpaidLeaveDays: string;
    absentDays: string;
    unpaidDayDeduction: string;
    otherDeductions: string;
    netPay: string;
    status: string;
  };
  labels: {
    title: string;
    employee: string;
    employeeNumber: string;
    warehouse: string;
    period: string;
    basicSalary: string;
    allowances: string;
    grossPay: string;
    unpaidLeave: string;
    absentDays: string;
    unpaidDeduction: string;
    otherDeductions: string;
    netPay: string;
    status: string;
  };
}) {
  const period = `${formatDateOnly(data.periodStart, { calendar: data.calendar })} – ${formatDateOnly(data.periodEnd, { calendar: data.calendar })}`;
  const safeLogoUrl = sanitizePdfLogoUrl(logoUrl);
  const rows = [
    [labels.basicSalary, `ETB ${data.basicSalary}`],
    [labels.allowances, `ETB ${data.allowances}`],
    [labels.grossPay, `ETB ${data.grossPay}`],
    [labels.unpaidLeave, `${data.unpaidLeaveDays} days`],
    [labels.absentDays, `${data.absentDays} days`],
    [labels.unpaidDeduction, `ETB ${data.unpaidDayDeduction}`],
    [labels.otherDeductions, `ETB ${data.otherDeductions}`],
  ];

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {safeLogoUrl ? <Image src={safeLogoUrl} style={styles.headerLogo} /> : null}
            <View style={{ flex: 1 }}>
              {companyName ? (
                <Text style={{ fontSize: 10, fontWeight: "bold", color: "#334155", marginBottom: 2 }}>
                  {companyName}
                </Text>
              ) : null}
              <Text style={styles.title}>{labels.title}</Text>
              <Text style={styles.subtitle}>
                {labels.employee}: {data.employeeName} ({data.employeeNumber}) · {data.branchName}
              </Text>
            </View>
          </View>
          <View style={{ alignItems: "flex-end", width: "33%" }}>
            <Text style={{ fontSize: 8.5, color: "#475569" }}>{labels.period}</Text>
            <Text style={{ fontSize: 8.5, fontWeight: "bold" }}>{period}</Text>
          </View>
        </View>

        {rows.map(([label, value]) => (
          <View key={label} style={styles.row} wrap={false}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
        <View style={[styles.row, styles.total]} wrap={false}>
          <Text style={styles.value}>{labels.netPay}</Text>
          <Text style={styles.value}>ETB {data.netPay}</Text>
        </View>
        <View style={styles.row} wrap={false}>
          <Text style={styles.label}>{labels.status}</Text>
          <Text style={styles.value}>{data.status}</Text>
        </View>

        <View style={styles.footer} fixed>
          <Text>{companyName || BRAND.name} — Confidential Payslip</Text>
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
