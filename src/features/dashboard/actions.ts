"use server";

import { z } from "zod";
import { permissionAction } from "@/lib/safe-action";
import { getDashboardSalesTrend } from "./queries";

const getSalesTrendSchema = z.object({
  period: z.enum(["week", "month", "quarter"]),
  warehouseId: z.string().optional(),
});

export const getSalesTrendAction = permissionAction("dashboard:view")
  .schema(getSalesTrendSchema)
  .action(async ({ parsedInput }) => {
    return getDashboardSalesTrend(parsedInput.period, parsedInput.warehouseId);
  });
