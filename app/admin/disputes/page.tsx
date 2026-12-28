import { getSandboxDb } from "@/lib/store/sandbox-store";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";

export default function AdminDisputesPage() {
  const db = getSandboxDb();
  const disputes = db.bookings.filter((b) => b.status === "disputed");
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Resolution" title="Disputes" description="Bookings escalated for administrative investigation." />
      <Card className="divide-y divide-urja-border">
        {disputes.length === 0 ? (
          <p className="p-6 text-sm text-urja-muted">No active disputes.</p>
        ) : disputes.map((d) => (
          <div key={d.id} className="flex items-center justify-between p-4 text-xs">
            <div>
              <p className="font-mono font-semibold">{d.referenceCode}</p>
              <p className="text-urja-muted">{d.disputeReason}</p>
            </div>
            <Badge tone="red">Disputed</Badge>
          </div>
        ))}
      </Card>
    </div>
  );
}
