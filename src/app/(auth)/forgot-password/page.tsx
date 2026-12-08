"use client";

import { useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BRAND } from "@/config/brand";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsPending(true);

    try {
      const response = await authClient.requestPasswordReset({
        email: email.trim().toLowerCase(),
        redirectTo: "/reset-password",
      });

      if (response.error) {
        setError(response.error.message || "Password Reset Failed");
      } else {
        setSubmitted(true);
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Unexpected Error");
      }
    } finally {
      setIsPending(false);
    }
  };

  return (
    <main className="flex min-h-svh items-center overflow-hidden bg-white text-neutral-950">
      <section className="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-8 px-6 py-12 sm:px-8 md:grid-cols-2 md:gap-12 lg:px-16">
        <div className="max-w-2xl text-left">
          <div className="w-full max-w-sm">
            <div className="space-y-6">
              <header className="space-y-2">
                <h1 className="text-4xl font-semibold tracking-tight text-neutral-950">
                  {"Forgot Password Title"}
                </h1>
                <p className="text-base leading-6 text-neutral-600">
                  {"Forgot Password Description"}
                </p>
              </header>

              {submitted ? (
                <div className="space-y-6">
                  <p
                    role="status"
                    className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800"
                  >
                    {"Password Reset Sent"}
                  </p>
                  <Link
                    href="/login"
                    className="inline-flex text-sm font-medium text-teal-700 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 focus-visible:outline-none"
                  >
                    {"Back To Sign In"}
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  {error && (
                    <p
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                    >
                      {error}
                    </p>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="email" required>{"Email"}</Label>
                    <Input
                      id="email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="user@supply.et"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={isPending}
                      className="h-11"
                    />
                  </div>
                  <Button
                    type="submit"
                    className="h-11 w-full bg-teal-700 text-base font-semibold hover:bg-teal-800"
                    disabled={isPending}
                  >
                    {isPending ? "Sending Reset Link" : "Send Reset Link"}
                  </Button>
                  <p className="text-center text-sm text-neutral-600">
                    {"Remember Password"}{" "}
                    <Link
                      href="/login"
                      className="font-medium text-teal-700 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 focus-visible:outline-none"
                    >
                      {"Sign In"}
                    </Link>
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
        <div className="hidden md:flex flex-col justify-center rounded-2xl border bg-muted/40 p-10 space-y-4">
          <span className="inline-block w-fit rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {BRAND.name}
          </span>
          <h2 className="text-2xl font-bold tracking-tight">{BRAND.tagline}</h2>
          <p className="text-sm text-muted-foreground">{BRAND.description}</p>
        </div>
      </section>
    </main>
  );
}
