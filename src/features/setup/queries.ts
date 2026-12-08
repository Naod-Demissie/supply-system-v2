import "server-only";
import { db } from "@/lib/db";

export async function isSystemInitialized(): Promise<boolean> {
  const userCount = await db.user.count();
  return userCount > 0;
}
