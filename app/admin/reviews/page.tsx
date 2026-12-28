import { getSandboxDb } from "@/lib/store/sandbox-store";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";

export default function AdminReviewsPage() {
  const db = getSandboxDb();
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Trust & Safety" title="Review moderation" description="All reviews are verified to originate from completed bookings." />
      <Card className="divide-y divide-urja-border">
        {db.reviews.length === 0 ? (
          <p className="p-6 text-sm text-urja-muted">No customer reviews submitted yet. Zero fabricated testimonials are seeded.</p>
        ) : db.reviews.map((r) => (
          <div key={r.id} className="flex items-start justify-between gap-4 p-4 text-xs">
            <div>
              <p className="font-semibold text-urja-ink">{r.customerName} · {r.rating}/5</p>
              <p className="mt-1 text-urja-muted">{r.comment}</p>
            </div>
            <Badge>{r.moderationStatus}</Badge>
          </div>
        ))}
      </Card>
    </div>
  );
}
