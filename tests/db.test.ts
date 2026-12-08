import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";

const hasRealDb =
  Boolean(process.env.DATABASE_URL) &&
  !process.env.DATABASE_URL!.includes("localhost:5432/supply_system");

describe("Database Connection Verification", () => {
  it.skipIf(!hasRealDb)(
    "should connect to Neon PostgreSQL and perform a query",
    async () => {
      const result = await db.$queryRaw<Array<{ connected: number }>>`SELECT 1 as connected;`;
      expect(result).toBeDefined();
      expect(result.length).toBeGreaterThan(0);
      expect(result[0]?.connected).toBe(1);
    },
    15000
  );
});
