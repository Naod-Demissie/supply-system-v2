"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { authClient } from "@/lib/auth/auth-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

function AcceptInviteForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsPending(true);

    try {
      const response = await authClient.resetPassword({
        newPassword: password,
        token,
      });

      if (response.error) {
        setError(response.error.message || "Failed to set password. The invite link may have expired (valid 48h).");
      } else {
        router.push("/login?invite=accepted");
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("An unexpected error occurred.");
      }
    } finally {
      setIsPending(false);
    }
  };

  if (!token) {
    return (
      <CardContent className="space-y-4">
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-400">
          Invalid or missing invitation token. Please check the link from your invite email.
        </div>
        <div className="text-center">
          <Link href="/login" className="text-sm font-medium text-teal-700 hover:underline dark:text-teal-400">
            Back to Sign In
          </Link>
        </div>
      </CardContent>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <CardContent className="space-y-4">
        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-400">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="password" required>Create Password (min 8 chars)</Label>
          <PasswordInput
            id="password"
            required
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isPending}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword" required>Confirm Password</Label>
          <PasswordInput
            id="confirmPassword"
            required
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={isPending}
          />
        </div>
      </CardContent>

      <CardFooter className="flex flex-col gap-3">
        <Button
          type="submit"
          className="w-full bg-teal-700 hover:bg-teal-800"
          disabled={isPending}
        >
          {isPending ? "Setting up account..." : "Activate Account & Sign In"}
        </Button>
      </CardFooter>
    </form>
  );
}

export default function AcceptInvitePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold tracking-tight text-teal-800 dark:text-teal-400">
            Accept Invitation
          </CardTitle>
          <CardDescription>
            Welcome to the Supply Management System. Set your password to activate your account.
          </CardDescription>
        </CardHeader>
        <Suspense fallback={<div className="p-6 text-center text-sm text-muted-foreground">Loading...</div>}>
          <AcceptInviteForm />
        </Suspense>
      </Card>
    </div>
  );
}
