import { z } from "zod";

export const verifyChekiSchema = z
  .object({
    bankAccountId: z.string().trim().optional(),
    bank: z.string().trim().optional(),
    reference: z.string().trim().min(1, "Reference or receipt ID is required"),
    accountNumber: z.string().trim().optional(),
    phoneNumber: z.string().trim().optional(),
  })
  .refine(
    (data) => Boolean(data.bankAccountId || data.bank),
    {
      message: "Select a bank account or payment provider first",
      path: ["bank"],
    }
  );

export type VerifyChekiInput = z.infer<typeof verifyChekiSchema>;
