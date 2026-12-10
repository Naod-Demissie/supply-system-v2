import React from "react";
import { View, Text, Image, StyleSheet } from "@react-pdf/renderer";
import { BRAND } from "@/config/brand";
import { getPdfCompanyNameLines, sanitizePdfLogoUrl } from "@/lib/pdf/fonts";

const styles = StyleSheet.create({
  container: {
    width: "58%",
    flexDirection: "column",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 5,
  },
  logo: {
    width: 32,
    height: 32,
    objectFit: "contain",
    marginRight: 8,
  },
  titleCol: {
    flex: 1,
    justifyContent: "center",
  },
  orgLine: {
    fontSize: 13,
    fontFamily: "NotoSansEthiopic",
    fontWeight: "bold",
    color: BRAND.colors.primary,
    lineHeight: 1.2,
  },
  subText: {
    fontSize: 8.5,
    color: "#475569",
    marginBottom: 1.5,
  },
});

export interface PdfBrandHeaderProps {
  companyName: string;
  logoUrl?: string | null;
  tin?: string | null;
  vatRegistrationNo?: string | null;
  phone?: string | null;
  address?: string | null;
  extraLines?: Array<string | null | undefined>;
}

export function PdfBrandHeader({
  companyName,
  logoUrl,
  tin,
  vatRegistrationNo,
  phone,
  address,
  extraLines,
}: PdfBrandHeaderProps) {
  const safeLogoUrl = sanitizePdfLogoUrl(logoUrl);
  const [line1, line2] = getPdfCompanyNameLines(companyName);

  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        {safeLogoUrl ? <Image src={safeLogoUrl} style={styles.logo} /> : null}
        <View style={styles.titleCol}>
          <Text style={styles.orgLine}>{line1}</Text>
          {line2 ? <Text style={styles.orgLine}>{line2}</Text> : null}
        </View>
      </View>
      {tin ? <Text style={styles.subText}>TIN: {tin}</Text> : null}
      {vatRegistrationNo ? (
        <Text style={styles.subText}>VAT Reg #: {vatRegistrationNo}</Text>
      ) : null}
      {phone ? <Text style={styles.subText}>Tel: {phone}</Text> : null}
      {address ? <Text style={styles.subText}>{address}</Text> : null}
      {extraLines?.map((line, idx) =>
        line ? (
          <Text key={idx} style={styles.subText}>
            {line}
          </Text>
        ) : null
      )}
    </View>
  );
}
