import Link from "next/link";
import { Card, PageHeader } from "@/components/ui/primitives";

export default function ProviderSettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settings"
        title="Provider settings"
        description="Manage verification details, safety notes, and residential masking preferences."
      />
      <Card className="space-y-3 p-6 text-sm text-urja-muted">
        <p>
          Residential addresses remain protected automatically whenever a location is flagged{" "}
          <code>isResidential: true</code>.
        </p>
        <Link href="/provider/verification" className="inline-block font-medium text-urja-ink underline">
          Review verification package →
        </Link>
      </Card>
    </div>
  );
}
