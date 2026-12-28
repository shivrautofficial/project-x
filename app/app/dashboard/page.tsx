import Link from "next/link";
import { ArrowRight, Bell, Bookmark, CalendarClock, Car, Search, Sparkles } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { getSandboxDb, sweepExpiredBookings } from "@/lib/store/sandbox-store";
import { BOOKING_STATUS_META } from "@/config/constants";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { formatDateTime, formatPaise } from "@/lib/utils";

export default async function CustomerDashboardPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const db = getSandboxDb();
  sweepExpiredBookings(db);

  const vehicles = db.vehicles.filter((v) => v.userId === user.id);
  const myBookings = db.bookings.filter((b) => b.customerId === user.id);
  const upcoming = myBookings.filter((b) =>
    ["pending_provider", "pending_payment", "confirmed", "in_progress"].includes(b.status)
  );
  const savedCount = db.savedChargers.filter((s) => s.userId === user.id).length;
  const unreadNotifs = db.notifications.filter((n) => n.userId === user.id && !n.isRead);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Customer Workspace"
        title={`Welcome back, ${user.fullName.split(" ")[0]}`}
        description="Search compatible chargers, track upcoming bookings, and manage your EV specs."
        action={
          <Link
            href="/app/explore"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-urja-ink px-4 text-sm font-medium text-white hover:bg-urja-pine"
          >
            <Search className="h-4 w-4 text-urja-accent" />
            Find a charger
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Upcoming bookings", value: upcoming.length, icon: CalendarClock, href: "/app/bookings" },
          { label: "Saved vehicles", value: vehicles.length, icon: Car, href: "/app/vehicles" },
          { label: "Saved chargers", value: savedCount, icon: Bookmark, href: "/app/saved" },
          { label: "Unread alerts", value: unreadNotifs.length, icon: Bell, href: "/app/notifications" },
        ].map((kpi) => (
          <Link key={kpi.label} href={kpi.href}>
            <Card className="p-4 transition-colors hover:border-urja-ink/30">
              <div className="flex items-center justify-between text-xs text-urja-muted">
                <span>{kpi.label}</span>
                <kpi.icon className="h-4 w-4 text-urja-ink" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold text-urja-ink">{kpi.value}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-urja-ink">Upcoming &amp; recent bookings</h2>
            <Link href="/app/bookings" className="text-xs font-medium text-urja-muted hover:text-urja-ink">
              View all →
            </Link>
          </div>
          {myBookings.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="h-5 w-5" />}
              title="No bookings yet"
              description="Pick a compatible charging point to test instant booking holds or manual host approval."
              action={
                <Link
                  href="/app/explore"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-urja-ink px-4 text-xs font-medium text-white"
                >
                  Explore chargers <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {myBookings.slice(0, 4).map((b) => {
                const meta = BOOKING_STATUS_META[b.status];
                const chg = db.chargers.find((c) => c.id === b.chargerId);
                return (
                  <Link key={b.id} href={`/app/bookings/${b.id}`} className="block">
                    <Card className="flex items-center justify-between gap-4 p-4 hover:border-urja-ink/30">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-urja-ink">
                            {b.referenceCode}
                          </span>
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        </div>
                        <p className="mt-1 truncate text-sm font-medium text-urja-ink">
                          {chg?.name || "Charging point"}
                        </p>
                        <p className="text-xs text-urja-muted">{formatDateTime(b.startTime)}</p>
                      </div>
                      <span className="shrink-0 font-mono text-sm font-semibold text-urja-ink">
                        {formatPaise(b.pricing.totalAmountPaise, true)}
                      </span>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-urja-ink">Primary vehicle</h2>
              <Link href="/app/vehicles" className="text-xs text-urja-accent-strong hover:underline">
                Manage
              </Link>
            </div>
            {vehicles.length > 0 ? (
              <div className="mt-3 space-y-1">
                <p className="text-base font-semibold text-urja-ink">
                  {vehicles[0].make} {vehicles[0].model}
                </p>
                <p className="text-xs text-urja-muted">
                  AC {vehicles[0].maxAcKw} kW · DC {vehicles[0].maxDcKw} kW · {vehicles[0].batteryKwh} kWh
                </p>
              </div>
            ) : (
              <p className="mt-2 text-xs text-urja-muted">
                No vehicle saved yet. Add your EV so compatibility checks run automatically.
              </p>
            )}
          </Card>

          <Card className="border-urja-border-dark bg-urja-ink p-5 text-white">
            <Sparkles className="h-5 w-5 text-urja-accent" />
            <h2 className="mt-3 text-sm font-semibold">URJA Assist</h2>
            <p className="mt-1 text-xs leading-relaxed text-white/70">
              Ask about compatible chargers, connector standards, or your booking status.
            </p>
            <Link
              href="/app/assist"
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-urja-accent hover:underline"
            >
              Open assistant <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
