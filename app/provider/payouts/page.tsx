import { Card, PageHeader } from "@/components/ui/primitives";

export default function ProviderPayoutsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settlements"
        title="Payouts"
        description="Automated bank settlements remain disabled while live payments are gated behind marketplace compliance approval."
      />
      <Card className="p-6 text-sm text-urja-muted">
        <p>
          Payout settlement workflows are modeled in the <code>payouts</code> and{" "}
          <code>ledger_entries</code> tables. Live provider bank disbursements require completed
          gateway sub-merchant onboarding, KYC/tax verification, and RBI compliance review.
        </p>
      </Card>
    </div>
  );
}
