import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Card } from "@/components/ui/primitives";

export default function VerifyEmailPage() {
  return (
    <Card className="space-y-4 p-6">
      <MailCheck className="h-8 w-8 text-urja-accent-strong" />
      <h1 className="text-xl font-semibold text-urja-ink">Verify your email address</h1>
      <p className="text-sm leading-relaxed text-urja-muted">
        In production Supabase mode, confirmation links verify your address before sensitive booking
        and hosting actions. In local sandbox mode, accounts can proceed immediately to onboarding.
      </p>
      <Link
        href="/onboarding"
        className="inline-flex h-10 items-center justify-center rounded-lg bg-urja-ink px-4 text-sm font-medium text-white"
      >
        Continue to onboarding
      </Link>
    </Card>
  );
}
