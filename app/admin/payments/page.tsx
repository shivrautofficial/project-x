import { getSandboxDb } from "@/lib/store/sandbox-store";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";
import { formatDateTime, formatPaise } from "@/lib/utils";

export default function AdminPaymentsPage() {
  const db = getSandboxDb();
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Finance" title="Payments & webhook events" description="Sandbox mode active — live payments are strictly gated." />
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-urja-border bg-urja-canvas text-urja-muted">
            <tr>
              <th className="px-4 py-3">Order ID</th>
              <th className="px-4 py-3">Mode</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-urja-border">
            {db.payments.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-urja-muted">No payments recorded yet.</td></tr>
            ) : db.payments.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono">{p.gatewayOrderId}</td>
                <td className="px-4 py-3 uppercase">{p.mode}</td>
                <td className="px-4 py-3"><Badge tone={p.status === "captured" ? "green" : "amber"}>{p.status}</Badge></td>
                <td className="px-4 py-3 font-mono">{formatPaise(p.amountPaise, true)}</td>
                <td className="px-4 py-3 text-urja-muted">{formatDateTime(p.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
