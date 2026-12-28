import { VERIFICATION_STATUS_META } from "@/config/constants";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";

export default function AdminProvidersPage() {
  const db = getSandboxDb();
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Supply" title="Providers" description="Private hosts and commercial station operators." />
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-urja-border bg-urja-canvas text-urja-muted">
            <tr>
              <th className="px-4 py-3">Provider</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Verification</th>
              <th className="px-4 py-3">Bays</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-urja-border">
            {db.providers.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-medium text-urja-ink">{p.displayName}</td>
                <td className="px-4 py-3 capitalize">{p.providerType}</td>
                <td className="px-4 py-3">
                  <Badge tone={VERIFICATION_STATUS_META[p.verificationStatus].tone}>
                    {VERIFICATION_STATUS_META[p.verificationStatus].label}
                  </Badge>
                </td>
                <td className="px-4 py-3 font-mono">
                  {db.chargers.filter((c) => c.providerId === p.id).length}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
