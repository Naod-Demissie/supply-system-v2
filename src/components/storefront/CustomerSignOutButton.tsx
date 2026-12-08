"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth/auth-client";

export function CustomerSignOutButton() {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={signingOut}
      onClick={handleSignOut}
      className="cursor-pointer gap-1.5 text-destructive hover:text-destructive"
    >
      <LogOut className="h-4 w-4" />
      <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
    </Button>
  );
}
