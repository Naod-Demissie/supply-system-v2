import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import { env } from "@/lib/env";

// Use persistent WebSocket pooling when native WebSocket is available (Node 22+ / Edge);
// fall back to HTTP fetch only in environments without WebSocket.
neonConfig.poolQueryViaFetch = typeof globalThis.WebSocket === "undefined";

const baseFetch = globalThis.fetch;
if (baseFetch && neonConfig.poolQueryViaFetch) {
  neonConfig.fetchFunction = async (url: string | URL | Request, init?: RequestInit) => {
    let attempts = 0;
    while (attempts < 2) {
      try {
        return await baseFetch(url, init);
      } catch (err) {
        attempts++;
        if (attempts >= 2) throw err;
        await new Promise((r) => setTimeout(r, 200 * attempts));
      }
    }
    return baseFetch(url, init);
  };
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const adapter = new PrismaNeon(
  {
    connectionString: env.DATABASE_URL,
  },
  {
    onPoolError: (err) => {
      console.warn("Neon pool connection error (handled):", err.message || err);
    },
    onConnectionError: (err) => {
      console.warn("Neon client connection error (handled):", err.message || err);
    },
  }
);

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
