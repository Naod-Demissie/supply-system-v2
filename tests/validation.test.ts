import { describe, expect, it } from "vitest";
import {
  ethiopianPhoneSchema,
  optionalPhoneSchema,
  phoneSchema,
  tinSchema,
} from "@/lib/validation";
import {
  formatEthiopianAddress,
  formatEthiopianPhone,
  formatTIN,
} from "@/lib/constants/ethiopia";

describe("Ethiopian Phone Validation Schema", () => {
  it("accepts and normalizes valid mobile numbers", () => {
    expect(ethiopianPhoneSchema.parse("+251911223344")).toBe("+251911223344");
    expect(ethiopianPhoneSchema.parse("0911223344")).toBe("+251911223344");
    expect(ethiopianPhoneSchema.parse("+251711223344")).toBe("+251711223344");
    expect(ethiopianPhoneSchema.parse("0711223344")).toBe("+251711223344");
  });

  it("accepts and normalizes valid landline numbers", () => {
    expect(ethiopianPhoneSchema.parse("+251111223344")).toBe("+251111223344");
    expect(ethiopianPhoneSchema.parse("0111223344")).toBe("+251111223344");
  });

  it("rejects invalid phone numbers", () => {
    expect(() => ethiopianPhoneSchema.parse("123456")).toThrow();
    expect(() => ethiopianPhoneSchema.parse("+1234567890")).toThrow();
    expect(() => ethiopianPhoneSchema.parse("0811223344")).toThrow(); // Invalid prefix 08
    expect(() => ethiopianPhoneSchema.parse("+2519112233")).toThrow(); // Too short
  });
});

describe("International phone validation schema", () => {
  it("normalizes international formats and Ethiopian local numbers", () => {
    expect(phoneSchema.parse("+44 20 7946 0958")).toBe("+442079460958");
    expect(phoneSchema.parse("+1 (415) 555-0148")).toBe("+14155550148");
    expect(phoneSchema.parse("0911223344")).toBe("+251911223344");
  });

  it("accepts optional empty values and rejects invalid international numbers", () => {
    expect(optionalPhoneSchema.parse("")).toBeUndefined();
    expect(() => phoneSchema.parse("1234567890")).toThrow();
    expect(() => phoneSchema.parse("+123456")).toThrow();
  });
});

describe("TIN Validation Schema", () => {
  it("accepts valid 10-digit TINs", () => {
    expect(tinSchema.parse("0012345678")).toBe("0012345678");
    expect(tinSchema.parse("1234567890")).toBe("1234567890");
  });

  it("rejects invalid TINs", () => {
    expect(() => tinSchema.parse("12345")).toThrow(); // Too short
    expect(() => tinSchema.parse("12345678901")).toThrow(); // Too long
    expect(() => tinSchema.parse("12345abcde")).toThrow(); // Non-digits
  });
});

describe("Ethiopian Address and Helpers", () => {
  it("formats phone numbers nicely", () => {
    expect(formatEthiopianPhone("+251911223344")).toBe("+251 91 122 3344");
    expect(formatEthiopianPhone("0911223344")).toBe("09 112 23 344");
  });

  it("formats TIN numbers with dashes", () => {
    expect(formatTIN("0012345678")).toBe("001-234-5678");
  });

  it("formats addresses with locale region", () => {
    const addr = {
      region: "addis_ababa",
      woreda: "03",
      kebele: "05",
      street: "Bole Medhanialem",
    };
    expect(formatEthiopianAddress(addr, "en")).toBe(
      "Bole Medhanialem, Kebele 05, Woreda 03, Addis Ababa"
    );
    expect(formatEthiopianAddress(addr, "am")).toBe(
      "Bole Medhanialem, Kebele 05, Woreda 03, አዲስ አበባ"
    );
    expect(formatEthiopianAddress(addr, "om")).toBe(
      "Bole Medhanialem, Kebele 05, Woreda 03, Finfinnee"
    );
  });
});
