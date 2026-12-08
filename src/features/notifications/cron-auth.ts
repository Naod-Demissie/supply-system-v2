import { NextRequest } from "next/server";
import { env } from "@/lib/env";

export function verifyCronAuth(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization");
  if (!authHeader) {
    return false;
  }

  const expectedToken = env.CRON_SECRET;
  if (!expectedToken) {
    return false;
  }

  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") {
    return false;
  }

  return parts[1] === expectedToken;
}
