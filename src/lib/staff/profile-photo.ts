export const PROFILE_PHOTO_MAX_BYTES = 1_000_000;
export const PROFILE_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export function hasValidProfilePhotoSignature(
  contentType: string,
  bytes: Uint8Array
): boolean {
  if (contentType === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (contentType === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }

  if (contentType === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }

  return false;
}

export function isManagedProfilePhotoPath(
  imagePath: string | null | undefined,
  userId: string
): imagePath is string {
  if (typeof imagePath !== "string") return false;
  if (imagePath.startsWith("data:image/")) return true;
  return (
    imagePath.startsWith(`staff/${userId}/`) &&
    !imagePath.includes("\\") &&
    !imagePath.split("/").some((part) => part === "." || part === "..")
  );
}

export function getProfilePhotoRouteUrl(
  userId: string,
  imagePath: string | null | undefined
): string | null {
  return isManagedProfilePhotoPath(imagePath, userId)
    ? `/api/users/${encodeURIComponent(userId)}/photo`
    : null;
}
