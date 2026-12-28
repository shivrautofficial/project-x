import Link from "next/link";
import { ShieldCheck, Users, Zap, CalendarClock, AlertTriangle } from "lucide-react";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { Card, PageHeader } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export default function AdminDashboardPage() {
  const db = getSandboxDb();
  const pendingVer = db.verificationRecords.filter(
    (v) => v.status === "pending" || v.status === "under_review"
  );
  const disputes = db.bookings.filter((b) => b.status === "disputed");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations Console"
        title="Admin overview"
        description="Server-enforced administrative workspace for verification, safety moderation, launch cities, and audit trails."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Pending verification", val: pendingVer.length, icon: ShieldCheck, href: "/admin/verification" },
          { label: "Registered accounts", val: db.profiles.length, icon: Users, href: "/admin/users" },
          { label: "Total charging points", val: db.chargers.length, icon: Zap, href: "/admin/chargers" },
          { label: "Open disputes", val: disputes.length, icon: AlertTriangle, href: "/admin/disputes" },
        ].map((k) => (
          <Link key={k.label} href={k.href}>
            <Card className="p-4 hover:border-urja-ink/30">
              <div className="flex items-center justify-between text-xs text-urja-muted">
                <span>{k.label}</span>
                <k.icon className="h-4 w-4 text-urja-ink" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold text-urja-ink">{k.val}</p>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-urja-ink">
            <CalendarClock className="h-4 w-4" /> Recent audit trail
          </h2>
          <Link href="/admin/audit-logs" className="text-xs text-urja-accent-strong hover:underline">
            View all →
          </Link>
        </div>
        <div className="mt-3 divide-y divide-urja-border text-xs">
          {db.auditLogs.slice(0, 6).map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div>
                <span className="font-mono font-semibold text-urja-ink">{log.action}</span>
                <span className="ml-2 text-urja-muted">
                  ({log.entityType}:{log.entityId})
                </span>
              </div>
              <span className="font-mono text-[10px] text-urja-muted">
                {formatDateTime(log.createdAt)}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
