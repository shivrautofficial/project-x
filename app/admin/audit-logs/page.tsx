import { getSandboxDb } from "@/lib/store/sandbox-store";
import { Card, PageHeader } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export default function AdminAuditLogsPage() {
  const db = getSandboxDb();
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Compliance" title="Audit logs" description="Append-only security, booking, verification, and webhook event history." />
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-urja-border bg-urja-canvas text-urja-muted">
            <tr>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-urja-border">
            {db.auditLogs.map((log) => (
              <tr key={log.id}>
                <td className="px-4 py-3 font-mono font-semibold text-urja-ink">{log.action}</td>
                <td className="px-4 py-3 font-mono">{log.entityType}:{log.entityId}</td>
                <td className="px-4 py-3 font-mono text-urja-muted">{log.actorUserId || "system"}</td>
                <td className="px-4 py-3 text-urja-muted">{formatDateTime(log.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
