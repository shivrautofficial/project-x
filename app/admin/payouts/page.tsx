import { getSandboxDb } from "@/lib/store/sandbox-store";
import { Card, PageHeader } from "@/components/ui/primitives";

export default function AdminPayoutsPage() {
  const db = getSandboxDb();
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Settlements" title="Provider payouts" description="Disbursements stay disabled until live gateway onboarding & compliance review complete." />
      <Card className="p-6 text-sm text-urja-muted">
        Total payout records: <strong className="font-mono text-urja-ink">{db.payouts.length}</strong>.
        Provider balances are derived strictly from <code>ledger_entries</code>.
      </Card>
    </div>
  );
}
