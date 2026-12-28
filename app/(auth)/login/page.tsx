"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight } from "lucide-react";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

const SANDBOX_ACCOUNTS = [
  { label: "EV Driver", email: "driver@sandbox.urja.local", dest: "/app/dashboard" },
  { label: "Private Host", email: "host@sandbox.urja.local", dest: "/provider/dashboard" },
  { label: "Commercial Op", email: "operator@sandbox.urja.local", dest: "/provider/dashboard" },
  { label: "Admin", email: "admin@sandbox.urja.local", dest: "/admin/dashboard" },
];

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (loginEmail: string, loginPassword: string, destination = "/app/dashboard") => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message || "Invalid email or password.");
        return;
      }
      toast(`Signed in as ${data.user.fullName}`, "success");
      const target =
        destination === "/app/dashboard" && data.user.capabilities.includes("admin")
          ? "/admin/dashboard"
          : destination;
      router.push(target);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-urja-ink">Sign in to URJA</h1>
        <p className="mt-1 text-sm text-urja-muted">
          New here?{" "}
          <Link href="/register" className="font-medium text-urja-ink underline underline-offset-4">
            Create an account
          </Link>
        </p>
      </div>

      <Card className="p-6">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            handleLogin(email, password);
          }}
        >
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <Label htmlFor="login-email">Email address</Label>
            <Input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <Label htmlFor="login-password" className="mb-0">
                Password
              </Label>
              <Link href="/forgot-password" className="text-xs text-urja-muted hover:text-urja-ink">
                Forgot password?
              </Link>
            </div>
            <Input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Signing in…" : "Sign in"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>
      </Card>

      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-900">
          Sandbox Quick-Login (Local Preview Only)
        </p>
        <p className="mt-1 text-xs text-amber-800">
          Password for preview accounts: <code className="font-mono font-semibold">urja-demo-password</code>
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {SANDBOX_ACCOUNTS.map((acc) => (
            <Button
              key={acc.email}
              type="button"
              variant="secondary"
              size="sm"
              disabled={submitting}
              onClick={() => handleLogin(acc.email, "urja-demo-password", acc.dest)}
              className="justify-between"
            >
              <span>{acc.label}</span>
              <ArrowRight className="h-3 w-3 text-urja-muted" />
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
