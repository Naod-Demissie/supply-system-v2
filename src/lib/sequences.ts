import { Prisma } from "@prisma/client";

export interface SequenceOptions {
  warehouseId: string;
  branchCode: string;
  docType:
    | "PO"
    | "GRN"
    | "REC"
    | "SC"
    | "SO"
    | "INV"
    | "DN"
    | "RCT"
    | "ISS"
    | "RET"
    | "REQ"
    | "TRF"
    | "JV"
    | "DEP"
    | "CUS";
  year?: number;
}

/**
 * Atomically increments DocumentSequence and returns a formatted document number.
 * Format: {docType}-{YYMM}-{0001}
 * e.g., PO-2612-0001
 */
export async function getNextSequenceNumber(
  tx: Prisma.TransactionClient,
  options: SequenceOptions
): Promise<string> {
  const now = new Date();
  const currentYear = options.year ?? now.getUTCFullYear();
  const shortYear = String(currentYear).slice(-2);
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");

  // Use a single canonical warehouse row so sequence numbers are globally unique
  // without needing branch codes in the document number.
  const primaryWarehouse = await tx.warehouse?.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  const sequenceWarehouseId = primaryWarehouse?.id ?? options.warehouseId;

  const seq = await tx.documentSequence.upsert({
    where: {
      warehouseId_docType_year: {
        warehouseId: sequenceWarehouseId,
        docType: options.docType,
        year: currentYear,
      },
    },
    update: {
      lastNumber: {
        increment: 1,
      },
    },
    create: {
      warehouseId: sequenceWarehouseId,
      docType: options.docType,
      year: currentYear,
      lastNumber: 1,
    },
  });

  const formattedSeq = String(seq.lastNumber).padStart(4, "0");
  return `${options.docType}-${shortYear}${month}-${formattedSeq}`;
}
