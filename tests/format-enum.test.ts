import { describe, expect, it } from "vitest";
import { formatEnumValue } from "@/lib/format-enum";

describe("formatEnumValue", () => {
  it("uses readable labels for locale, calendar, and role values", () => {
    expect(formatEnumValue("en")).toBe("English");
    expect(formatEnumValue("ETHIOPIAN")).toBe("Ethiopian (EC)");
    expect(formatEnumValue("SALES")).toBe("Sales Rep");
  });

  it("formats unmapped enum values as title-cased labels", () => {
    expect(formatEnumValue("PENDING_RECEIPT")).toBe("Pending Receipt");
  });
});
