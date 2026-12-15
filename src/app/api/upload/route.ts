import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { getSession } from "@/lib/auth/session";
import { env } from "@/lib/env";

const ALLOWED_FOLDERS = new Set([
  "products",
  "categories",
  "payment-proofs",
  "remittances",
  "visits",
  "expenses",
  "avatars",
]);

const ALLOWED_IMAGE_EXTS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "bmp",
  "heic",
  "heif",
  "avif",
  "tiff",
  "tif",
]);

function isSupportedUploadType(mime: string, filename: string): string | null {
  const lower = mime.toLowerCase().trim();
  if (lower === "image/jpg") return "image/jpeg";
  if (lower.startsWith("image/")) return lower;
  if (lower === "application/pdf") return "application/pdf";
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (ALLOWED_IMAGE_EXTS.has(ext)) {
    return ext === "jpg" ? "image/jpeg" : `image/${ext}`;
  }
  return null;
}

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") || "products");
    const folder = ALLOWED_FOLDERS.has(folderRaw) ? folderRaw : "products";

    const role = (session.user as unknown as Record<string, unknown>).role as string | undefined;
    if (role === "CUSTOMER" && folder !== "payment-proofs") {
      return NextResponse.json({ error: "Forbidden folder for customer" }, { status: 403 });
    }

    if (!(file instanceof Blob) || file.size === 0) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File size exceeds 5 MB limit" },
        { status: 400 }
      );
    }
    const fileName =
      file instanceof File && file.name ? file.name : `upload-${Date.now()}.jpg`;
    const normalizedType = isSupportedUploadType(file.type || "", fileName);
    if (!normalizedType) {
      return NextResponse.json(
        { error: "Unsupported file type. Please upload an image or PDF." },
        { status: 400 }
      );
    }

    if (!env.BLOB_READ_WRITE_TOKEN) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const base64 = buffer.toString("base64");
      return NextResponse.json({
        url: `data:${normalizedType};base64,${base64}`,
      });
    }

    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const blob = await put(`${folder}/${Date.now()}-${safeName}`, file, {
      access: "public",
      token: env.BLOB_READ_WRITE_TOKEN,
    });

    return NextResponse.json({ url: blob.url });
  } catch (error) {
    console.error("Upload failed:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
