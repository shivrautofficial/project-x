import Link from "next/link";
import { Card } from "@/components/ui/primitives";

export default function ResetPasswordPage() {
  return (
    <Card className="space-y-3 p-6">
      <h1 className="text-xl font-semibold text-urja-ink">Set a new password</h1>
      <p className="text-sm text-urja-muted">
        Password recovery tokens are verified through Supabase Auth when{" "}
        <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> is connected.
      </p>
      <Link href="/login" className="inline-block text-sm font-medium text-urja-ink underline">
        Back to sign in
      </Link>
    </Card>
  );
}
