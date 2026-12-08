import { describe, expect, it } from "vitest";
import {
  getProfilePhotoRouteUrl,
  hasValidProfilePhotoSignature,
  isManagedProfilePhotoPath,
} from "@/lib/staff/profile-photo";

describe("staff profile photos", () => {
  it("checks supported image signatures against the declared MIME type", () => {
    expect(
      hasValidProfilePhotoSignature(
        "image/jpeg",
        Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])
      )
    ).toBe(true);
    expect(
      hasValidProfilePhotoSignature(
        "image/png",
        Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      )
    ).toBe(true);
    expect(
      hasValidProfilePhotoSignature(
        "image/webp",
        Uint8Array.from([
          0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
        ])
      )
    ).toBe(true);
    expect(
      hasValidProfilePhotoSignature(
        "image/png",
        Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])
      )
    ).toBe(false);
  });

  it("only creates photo routes for paths owned by that staff user", () => {
    expect(isManagedProfilePhotoPath("staff/user-1/profile.webp", "user-1")).toBe(
      true
    );
    expect(
      getProfilePhotoRouteUrl("user-1", "staff/user-1/profile.webp")
    ).toBe("/api/users/user-1/photo");
    expect(
      getProfilePhotoRouteUrl("user-1", "staff/user-2/profile.webp")
    ).toBeNull();
    expect(
      getProfilePhotoRouteUrl("user-1", "staff/user-1/../secret.webp")
    ).toBeNull();
  });
});
