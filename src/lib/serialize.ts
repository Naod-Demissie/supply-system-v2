import { Prisma } from "@prisma/client";

/**
 * Deeply serializes an object or array so that Prisma.Decimal instances are converted
 * to string format (or numbers) and Date instances are converted to ISO strings or kept,
 * ensuring they can be safely passed across Server Component to Client Component boundaries.
 */
export function serializeForClient<T>(data: T): T {
  if (data === null || data === undefined) {
    return data;
  }

  if (data instanceof Prisma.Decimal) {
    return data.toString() as unknown as T;
  }

  if (Array.isArray(data)) {
    return data.map((item) => serializeForClient(item)) as unknown as T;
  }

  if (typeof data === "object" && !(data instanceof Date)) {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
      result[key] = serializeForClient(value);
    }
    return result as T;
  }

  return data;
}

