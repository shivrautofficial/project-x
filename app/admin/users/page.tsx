import { getSandboxDb } from "@/lib/store/sandbox-store";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";

export default function AdminUsersPage() {
  const db = getSandboxDb();
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Identity" title="Users & capabilities" description="Multi-capability shared accounts." />
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-urja-border bg-urja-canvas text-urja-muted">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Capabilities</th>
              <th className="px-4 py-3">Demo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-urja-border">
            {db.profiles.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-medium text-urja-ink">{u.fullName}</td>
                <td className="px-4 py-3 font-mono">{u.email}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {u.capabilities.map((c) => (
                      <Badge key={c} tone="green">{c}</Badge>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">{u.isDemo ? <Badge tone="amber">Demo</Badge> : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
