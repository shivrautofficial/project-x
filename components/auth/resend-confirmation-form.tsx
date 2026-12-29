"use client";

import { useState } from "react";
import { Button, Input, Label } from "@/components/ui/primitives";

export function ResendConfirmationForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/v1/auth/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      setMessage(
        response.ok
          ? "If the account can receive a verification email, a new link has been requested."
          : "Unable to request a new link. Check the email address and try again later."
      );
    } catch {
      setMessage("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="space-y-3 border-t border-urja-line pt-4" onSubmit={submit}>
      <Label htmlFor="resend-confirmation-email">Request another verification link</Label>
      <Input
        id="resend-confirmation-email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      {message && <p role="status" className="text-sm text-urja-muted">{message}</p>}
      <Button type="submit" variant="secondary" disabled={submitting}>
        {submitting ? "Requesting…" : "Resend verification"}
      </Button>
    </form>
  );
}
