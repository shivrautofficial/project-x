import Link from "next/link";
import { getPublicIntegrationFlags } from "@/lib/env";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";

export default function SettingsPage() {
  const flags = getPublicIntegrationFlags();
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settings"
        title="Environment & integration status"
        description="Read-only boolean status flags for connected external services. Secret keys are never exposed."
      />
      <Card className="divide-y divide-urja-border">
        {[
          { label: "Data backend mode", val: flags.dataMode, ok: true },
          { label: "Payment mode", val: flags.paymentMode, ok: flags.paymentMode === "sandbox" },
          { label: "Live payments enabled", val: flags.livePaymentsEnabled ? "enabled" : "disabled", ok: true },
          { label: "Supabase configured", val: flags.supabaseConfigured ? "yes" : "no (sandbox)", ok: flags.supabaseConfigured },
          { label: "Maps tile API key", val: flags.mapsConfigured ? "yes" : "coordinate fallback", ok: flags.mapsConfigured },
          { label: "OpenAI API (URJA Assist)", val: flags.openAIConfigured ? "yes" : "deterministic fallback", ok: flags.openAIConfigured },
          { label: "Email provider (Resend)", val: flags.emailConfigured ? "yes" : "in-app outbox", ok: flags.emailConfigured },
        ].map((row) => (
          <div key={row.label} className="flex items-center justify-between px-5 py-3.5 text-sm">
            <span className="text-urja-ink">{row.label}</span>
            <Badge tone={row.ok ? "green" : "amber"}>{row.val}</Badge>
          </div>
        ))}
      </Card>
      <Link href="/onboarding" className="inline-block text-sm font-medium text-urja-ink underline">
        Add private or commercial provider capability →
      </Link>
    </div>
  );
}
