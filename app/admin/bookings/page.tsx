import { BOOKING_STATUS_META } from "@/config/constants";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";
import { formatDateTime, formatPaise } from "@/lib/utils";

export default function AdminBookingsPage() {
  const db = getSandboxDb();
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Transactions" title="Bookings" description="Investigate reservation states and holds across the marketplace." />
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-urja-border bg-urja-canvas text-urja-muted">
            <tr>
              <th className="px-4 py-3">Ref</th>
              <th className="px-4 py-3">Mode</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Slot Start</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-urja-border">
            {db.bookings.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-urja-muted">No bookings created yet.</td></tr>
            ) : db.bookings.map((b) => (
              <tr key={b.id}>
                <td className="px-4 py-3 font-mono font-semibold">{b.referenceCode}</td>
                <td className="px-4 py-3 capitalize">{b.bookingMode}</td>
                <td className="px-4 py-3"><Badge tone={BOOKING_STATUS_META[b.status].tone}>{BOOKING_STATUS_META[b.status].label}</Badge></td>
                <td className="px-4 py-3 font-mono">{formatPaise(b.pricing.totalAmountPaise, true)}</td>
                <td className="px-4 py-3 text-urja-muted">{formatDateTime(b.startTime)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
