"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button, Card, Input, Label } from "@/components/ui/primitives";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) {
        const body = await response.json();
        setError(body?.error?.message || "Unable to request password reset.");
        return;
      }
      setSent(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-urja-ink">Reset your password</h1>
        <p className="mt-1 text-sm text-urja-muted">
          Enter your email to request a password reset link via Supabase Auth.
        </p>
      </div>

      <Card className="p-6">
        {sent ? (
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2 font-medium text-emerald-800">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              Request recorded
            </div>
            <p className="text-urja-muted">
              If an account exists for this address and email delivery is configured, a password
              reset link will arrive shortly.
            </p>
            <Link href="/login" className="inline-block text-xs font-semibold text-urja-ink underline">
              Return to sign in
            </Link>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={submit}
          >
            {error && <p className="text-sm text-red-700">{error}</p>}
            <div>
              <Label htmlFor="fp-email">Email address</Label>
              <Input
                id="fp-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Sending…" : "Send reset link"}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
