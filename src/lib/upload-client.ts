"use client";

import imageCompression from "browser-image-compression";

export type UploadFolder =
  | "products"
  | "categories"
  | "payment-proofs"
  | "remittances"
  | "visits"
  | "expenses";

export async function compressAndUploadFile(
  file: File,
  folder: UploadFolder = "products"
): Promise<string> {
  let fileToUpload: File = file;

  if (file.type.startsWith("image/")) {
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.8,
        maxWidthOrHeight: 1400,
        useWebWorker: true,
      });
      fileToUpload = new File([compressed], file.name, {
        type: compressed.type || file.type,
      });
    } catch {
      // Fallback to original file if compression fails in browser
      fileToUpload = file;
    }
  }

  const formData = new FormData();
  formData.append("file", fileToUpload);
  formData.append("folder", folder);

  const res = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) {
    throw new Error(data.error || "Failed to upload file");
  }
  return data.url;
}
