import { describe, expect, it } from "vitest";
import { generateHumanIdentifier } from "@/lib/human-identifiers";

const readableAlphabet = "[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]";

describe("generateHumanIdentifier", () => {
  it("generates grouped, readable batch and supplier invoice identifiers", () => {
    expect(generateHumanIdentifier("batch")).toMatch(
      new RegExp(`^BATCH-${readableAlphabet}{4}-${readableAlphabet}{4}$`)
    );
    expect(generateHumanIdentifier("supplierInvoice")).toMatch(
      new RegExp(`^SUP-INV-${readableAlphabet}{4}-${readableAlphabet}{4}$`)
    );
  });

  it("generates warehouse codes within the configured 2-10 alphanumeric format", () => {
    expect(generateHumanIdentifier("warehouse")).toMatch(
      new RegExp(`^WH${readableAlphabet}{8}$`)
    );
  });
});
