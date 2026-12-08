import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatDateOnly } from "@/lib/calendar/date-utils";

const styles = StyleSheet.create({
  page: { padding: 38, fontSize: 10, color: "#172033", fontFamily: "Helvetica" },
  title: { fontSize: 18, fontWeight: "bold", marginBottom: 8, color: "#0f766e" },
  subtitle: { color: "#475569", marginBottom: 20 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 0.5,
    borderBottomColor: "#cbd5e1",
    paddingVertical: 8,
  },
  label: { color: "#475569" },
  value: { fontWeight: "bold" },
  total: { marginTop: 8, paddingTop: 12, borderTopWidth: 1.5, borderTopColor: "#0f766e" },
});

export function SalarySlipPdfDocument({
  data,
  labels,
}: {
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
        <Text style={styles.title}>{labels.title}</Text>
        <Text style={styles.subtitle}>{labels.employee}: {data.employeeName} · {data.branchName}</Text>
        <View style={styles.row}><Text style={styles.label}>{labels.period}</Text><Text style={styles.value}>{period}</Text></View>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
        <View style={[styles.row, styles.total]}>
          <Text style={styles.value}>{labels.netPay}</Text>
          <Text style={styles.value}>ETB {data.netPay}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>{labels.status}</Text>
          <Text style={styles.value}>{data.status}</Text>
        </View>
      </Page>
    </Document>
  );
}
