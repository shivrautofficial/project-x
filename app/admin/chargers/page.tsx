import { CONNECTOR_LABELS } from "@/config/constants";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";

export default function AdminChargersPage() {
  const db = getSandboxDb();
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Catalog" title="All charging points" description="Inspect technical specs, booking modes, and listing states." />
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-urja-border bg-urja-canvas text-urja-muted">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Connector</th>
              <th className="px-4 py-3">Power</th>
              <th className="px-4 py-3">Mode</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-urja-border">
            {db.chargers.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-medium text-urja-ink">{c.name}</td>
                <td className="px-4 py-3 font-mono">{CONNECTOR_LABELS[c.connectorStandard].short}</td>
                <td className="px-4 py-3 font-mono">{c.maxPowerKw} kW</td>
                <td className="px-4 py-3 capitalize">{c.bookingMode}</td>
                <td className="px-4 py-3"><Badge tone={c.status === "active" ? "green" : "amber"}>{c.status}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
