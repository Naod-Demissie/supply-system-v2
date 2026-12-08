import { describe, expect, it } from "vitest";
import { warehouseSchema } from "@/features/warehouses/schemas";
import { createUserSchema, updateUserSchema } from "@/features/users/schemas";
import { updateProfileSchema, changePasswordSchema } from "@/features/profile/schemas";
import { updateSettingsSchema } from "@/features/settings/schemas";
import { Role, CalendarPref } from "@prisma/client";

describe("Phase 3 - Warehouse Schema Validation", () => {
  it("validates valid warehouse data", () => {
    const valid = {
      name: "Bole Medhanialem Warehouse",
      code: "BR01",
      phone: "+251911223344",
      email: "bole@supply.et",
      region: "addis_ababa",
      zone: "Bole",
      woreda: "03",
      kebele: "05",
      streetAddress: "Next to Medhanialem Mall",
      isActive: true,
    };
    expect(() => warehouseSchema.parse(valid)).not.toThrow();
  });

  it("normalizes and validates warehouse codes", () => {
    // normalizes lowercase to uppercase
    const parsed = warehouseSchema.parse({
      name: "Main Warehouse",
      code: "br01",
      region: "addis_ababa",
      isActive: true,
    });
    expect(parsed.code).toBe("BR01");

    // too short (< 2)
    expect(() =>
      warehouseSchema.parse({
        name: "Main Warehouse",
        code: "B",
        region: "addis_ababa",
        isActive: true,
      })
    ).toThrow();

    // invalid characters (symbols)
    expect(() =>
      warehouseSchema.parse({
        name: "Main Warehouse",
        code: "BR-01",
        region: "addis_ababa",
        isActive: true,
      })
    ).toThrow();
  });

  it("rejects invalid regions", () => {
    expect(() =>
      warehouseSchema.parse({
        name: "Main Warehouse",
        code: "BR01",
        region: "invalid_region",
        isActive: true,
      })
    ).toThrow();
  });
});

describe("Phase 3 - User Schema Validation & Rules", () => {
  it("allows SYSTEM_ADMIN without warehouse assignments", () => {
    const ownerData = {
      name: "Ato Dawit",
      email: "dawit@supply.et",
      role: Role.SYSTEM_ADMIN,
      warehouseIds: [],
      isActive: true,
      locale: "en",
      calendarPref: CalendarPref.ETHIOPIAN,
    };
    expect(() => createUserSchema.parse(ownerData)).not.toThrow();
  });

  it("requires at least one warehouse for Sales, Store Keeper, and Operations Manager", () => {
    const cashierNoBranch = {
      name: "Abebe Kebede",
      email: "abebe@supply.et",
      role: Role.SALES,
      warehouseIds: [],
      isActive: true,
      locale: "en",
      calendarPref: CalendarPref.ETHIOPIAN,
    };
    expect(() => createUserSchema.parse(cashierNoBranch)).toThrow(
      /At least one warehouse must be assigned/
    );

    const cashierWithBranch = {
      ...cashierNoBranch,
      warehouseIds: ["warehouse-1"],
      employeeNumber: "ST-001",
      jobTitle: "Sales Representative",
      staffWarehouseId: "warehouse-1",
      hireDate: "2026-01-01",
    };
    expect(() => createUserSchema.parse(cashierWithBranch)).not.toThrow();
  });

  it("validates Ethiopian phone normalization in user creation", () => {
    const data = {
      name: "Chala Gemechu",
      email: "chala@supply.et",
      phone: "0912345678",
      role: Role.STORE_KEEPER,
      warehouseIds: ["warehouse-1"],
      employeeNumber: "ST-002",
      jobTitle: "Store Keeper",
      staffWarehouseId: "warehouse-1",
      hireDate: "2026-01-01",
      isActive: true,
      locale: "am",
      calendarPref: CalendarPref.ETHIOPIAN,
    };
    const parsed = createUserSchema.parse(data);
    expect(parsed.phone).toBe("+251912345678");
  });

  it("validates user update schema with id", () => {
    const updateData = {
      id: "user-123",
      name: "Updated Name",
      email: "updated@supply.et",
      role: Role.SALES,
      warehouseIds: ["warehouse-1"],
      isActive: true,
      locale: "en",
      calendarPref: CalendarPref.ETHIOPIAN,
    };
    expect(() => updateUserSchema.parse(updateData)).not.toThrow();
  });
});

describe("Phase 3 - Profile & Password Schema Validation", () => {
  it("validates profile updates", () => {
    const data = {
      name: "Aster Demissie",
      phone: "+251911223344",
      locale: "am",
      calendarPref: CalendarPref.ETHIOPIAN,
    };
    expect(() => updateProfileSchema.parse(data)).not.toThrow();
  });

  it("requires minimum 8 characters and matching confirmation for new passwords", () => {
    // Too short (< 8)
    expect(() =>
      changePasswordSchema.parse({
        currentPassword: "oldpassword123",
        newPassword: "short",
        confirmPassword: "short",
      })
    ).toThrow();

    // Mismatched confirmation
    expect(() =>
      changePasswordSchema.parse({
        currentPassword: "oldpassword123",
        newPassword: "validPassword123",
        confirmPassword: "differentPassword123",
      })
    ).toThrow(/do not match/);

    // Valid
    expect(() =>
      changePasswordSchema.parse({
        currentPassword: "oldpassword123",
        newPassword: "validPassword123",
        confirmPassword: "validPassword123",
      })
    ).not.toThrow();
  });
});

describe("Phase 3 - Settings Schema Validation", () => {
  it("validates organization settings", () => {
    const settings = {
      companyName: "Selam Food Supply",
      logoDataUrl: null,
      tin: "0012345678",
      vatRegistrationNo: "VAT-12345",
      licenseNo: "LIC-6789",
      vatRate: 15.0,
      pricesIncludeVat: false,
      defaultExpiryAlertDays: 90,
      lowStockEmailEnabled: true,
      expiryEmailEnabled: true,
      dailySummaryEmailEnabled: false,
      receiptFooter: "Thank you for choosing Selam Food Supply",
      defaultLocale: "en",
      defaultCalendar: CalendarPref.ETHIOPIAN,
    };
    expect(() => updateSettingsSchema.parse(settings)).not.toThrow();
  });

  it("rejects invalid TIN and out-of-range expiry alert windows", () => {
    const invalidTin = {
      companyName: "Selam Food Supply",
      logoDataUrl: null,
      tin: "123", // not 10 digits
      vatRate: 15.0,
      pricesIncludeVat: false,
      defaultExpiryAlertDays: 90,
      lowStockEmailEnabled: true,
      expiryEmailEnabled: true,
      dailySummaryEmailEnabled: false,
      defaultLocale: "en",
      defaultCalendar: CalendarPref.ETHIOPIAN,
    };
    expect(() => updateSettingsSchema.parse(invalidTin)).toThrow();

    const invalidExpiryDays = {
      companyName: "Selam Food Supply",
      logoDataUrl: null,
      tin: "0012345678",
      vatRate: 15.0,
      pricesIncludeVat: false,
      defaultExpiryAlertDays: 5, // minimum is 15
      lowStockEmailEnabled: true,
      expiryEmailEnabled: true,
      dailySummaryEmailEnabled: false,
      defaultLocale: "en",
      defaultCalendar: CalendarPref.ETHIOPIAN,
    };
    expect(() => updateSettingsSchema.parse(invalidExpiryDays)).toThrow();
  });

  it("accepts supported logo data URLs and rejects unsupported formats", () => {
    const settings = {
      companyName: "Selam Food Supply",
      logoDataUrl: "data:image/png;base64,aGVsbG8=",
      tin: "0012345678",
      vatRate: 15,
      pricesIncludeVat: false,
      defaultExpiryAlertDays: 90,
      lowStockEmailEnabled: true,
      expiryEmailEnabled: true,
      dailySummaryEmailEnabled: false,
      defaultLocale: "en",
      defaultCalendar: CalendarPref.ETHIOPIAN,
    };

    expect(() => updateSettingsSchema.parse(settings)).not.toThrow();
    expect(() =>
      updateSettingsSchema.parse({
        ...settings,
        logoDataUrl: "data:image/svg+xml;base64,PHN2Zy8+",
      })
    ).toThrow();
  });
});
