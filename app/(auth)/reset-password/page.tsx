"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Card, Input, Label } from "@/components/ui/primitives";

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<Card className="p-6">Loading password reset…</Card>}>
      <ResetPasswordForm />
    </Suspense>
  );
}

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      const response = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!response.ok) {
        const body = await response.json();
        setMessage(body?.error?.message || "Unable to reset password.");
        return;
      }
      setMessage("Password updated. You can now sign in.");
    } catch {
      setMessage("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="space-y-4 p-6">
      <h1 className="text-xl font-semibold text-urja-ink">Set a new password</h1>
      {searchParams.has("error") && (
        <p role="alert" className="text-sm text-red-700">
          This reset link is invalid or has expired. Request a new password reset link.
        </p>
      )}
      {message && <p className="text-sm text-urja-muted">{message}</p>}
      <form className="space-y-4" onSubmit={submit}>
        <div>
          <Label htmlFor="new-password">New password</Label>
          <Input
            id="new-password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? "Updating…" : "Update password"}
        </Button>
      </form>
      <Link href="/login" className="inline-block text-sm font-medium text-urja-ink underline">
        Back to sign in
      </Link>
    </Card>
  );
}
