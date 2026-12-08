"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "";
  const setupSuccess = searchParams.get("setup") === "success";
  const resetSuccess = searchParams.get("reset") === "success";
  const inviteAccepted = searchParams.get("invite") === "accepted";
  const inactiveError = searchParams.get("error") === "inactive";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authClient.signIn.email({
        email: email.trim().toLowerCase(),
        password,
      });
      if (res.error) {
        toast.error(res.error.message || "Invalid email or password");
        return;
      }
      const role = (res.data?.user as unknown as Record<string, unknown>)?.role;
      if (role && role !== "CUSTOMER") {
        toast.success("Signed in successfully");
        const staffTarget =
          nextPath.startsWith("/") &&
          !nextPath.startsWith("/account") &&
          !nextPath.startsWith("/checkout")
            ? nextPath
            : "/dashboard";
        router.push(staffTarget);
        router.refresh();
        return;
      }
      toast.success("Signed in successfully");
      router.push(nextPath.startsWith("/") ? nextPath : "/account");
      router.refresh();
    } catch {
      toast.error("Failed to sign in");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md px-4 py-12">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Sign In</CardTitle>
          <CardDescription>
            Sign in to place orders, track deliveries, or access the Staff Portal.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {(setupSuccess || resetSuccess || inviteAccepted) && (
            <div className="mb-4 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800">
              {setupSuccess
                ? "System setup complete. Sign in with your System Admin account."
                : resetSuccess
                  ? "Password reset successfully. Please sign in."
                  : "Invitation accepted. Please sign in."}
            </div>
          )}
          {inactiveError && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              Your account is inactive. Please contact an administrator.
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link href="/forgot-password" className="text-xs text-primary hover:underline">
                  Forgot password?
                </Link>
              </div>
              <PasswordInput
                id="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </form>

          <div className="mt-6 text-center text-xs text-muted-foreground">
            <p>
              New business customer?{" "}
              <Link
                href={`/register${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
                className="font-semibold text-primary hover:underline"
              >
                Create an account
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  );
}
