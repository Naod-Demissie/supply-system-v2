import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const setting = await db.setting.findUnique({
    where: { id: "singleton" },
    select: { logoDataUrl: true },
  });

  const logo = setting?.logoDataUrl;
  if (!logo) {
    return new NextResponse(null, { status: 404 });
  }

  if (logo.startsWith("data:image/")) {
    const commaIdx = logo.indexOf(",");
    if (commaIdx === -1) {
      return new NextResponse(null, { status: 404 });
    }
    const header = logo.slice(0, commaIdx);
    const body = logo.slice(commaIdx + 1);
    const mimeMatch = header.match(/^data:(image\/[a-zA-Z0-9.+_-]+)(;base64)?$/);
    const contentType = mimeMatch ? mimeMatch[1] : "image/png";
    const isBase64 = Boolean(mimeMatch?.[2]);
    const buffer = isBase64
      ? Buffer.from(body, "base64")
      : Buffer.from(decodeURIComponent(body), "utf8");

    return new Response(buffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buffer.length),
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return NextResponse.redirect(logo, {
    headers: {
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
