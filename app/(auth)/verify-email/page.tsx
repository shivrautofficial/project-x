import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { ResendConfirmationForm } from "@/components/auth/resend-confirmation-form";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <Card className="space-y-4 p-6">
      <MailCheck className="h-8 w-8 text-urja-accent-strong" />
      <h1 className="text-xl font-semibold text-urja-ink">Check your inbox</h1>
      {error === "link_invalid_or_expired" && (
        <p role="alert" className="text-sm text-red-700">
          This verification link is invalid or has expired. Request a new link and try again.
        </p>
      )}
      <p className="text-sm leading-relaxed text-urja-muted">
        If email confirmation is enabled, URJA sends a verification link to the address you
        registered. Open it to verify your account, then sign in to continue.
      </p>
      <ResendConfirmationForm />
      <Link
        href="/login"
        className="inline-flex h-10 items-center justify-center rounded-lg bg-urja-ink px-4 text-sm font-medium text-white"
      >
        Return to sign in
      </Link>
    </Card>
  );
}
