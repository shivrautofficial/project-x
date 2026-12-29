import Link from "next/link";
import { ArrowRight, PlusCircle, ShieldCheck, Wallet, Zap, CalendarClock } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { deriveProviderBalance, getSandboxDb } from "@/lib/store/sandbox-store";
import { VERIFICATION_STATUS_META } from "@/config/constants";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";
import { formatPaise } from "@/lib/utils";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function ProviderDashboardPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: providers } = await supabase
      .from("providers")
      .select("*")
      .eq("owner_user_id", user.id);
    const providerIds = (providers || []).map((provider) => provider.id);
    const [{ data: locations }, { data: chargers }, { data: bookings }] = await Promise.all([
      providerIds.length ? supabase.from("locations").select("id").in("provider_id", providerIds) : Promise.resolve({ data: [] }),
      providerIds.length ? supabase.from("chargers").select("id,status").in("provider_id", providerIds) : Promise.resolve({ data: [] }),
      providerIds.length ? supabase.from("bookings").select("status,provider_net_paise").in("provider_id", providerIds) : Promise.resolve({ data: [] }),
    ]);
    const pendingRequests = (bookings || []).filter((booking) => booking.status === "pending_provider").length;
    const netEarned = (bookings || [])
      .filter((booking) => ["confirmed", "completed", "in_progress"].includes(booking.status))
      .reduce((sum, booking) => sum + Number(booking.provider_net_paise || 0), 0);
    const verification = providers?.[0]?.verification_status || "not_submitted";
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Provider Hub"
          title="Manage locations, chargers & earnings"
          description="Operate private wallboxes or commercial multi-bay stations."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-4"><p className="text-xs text-urja-muted">Charging points</p><p className="mt-2 font-mono text-2xl font-semibold">{chargers?.length || 0}</p><p className="text-[11px] text-urja-muted">Across {locations?.length || 0} location(s)</p></Card>
          <Card className="p-4"><p className="text-xs text-urja-muted">Pending requests</p><p className="mt-2 font-mono text-2xl font-semibold">{pendingRequests}</p></Card>
          <Card className="p-4"><p className="text-xs text-urja-muted">Confirmed/completed net</p><p className="mt-2 font-mono text-2xl font-semibold">{formatPaise(netEarned, true)}</p></Card>
          <Card className="p-4"><p className="text-xs text-urja-muted">Verification</p><div className="mt-2"><Badge tone={VERIFICATION_STATUS_META[verification as keyof typeof VERIFICATION_STATUS_META]?.tone || "neutral"}>{VERIFICATION_STATUS_META[verification as keyof typeof VERIFICATION_STATUS_META]?.label || verification}</Badge></div></Card>
        </div>
      </div>
    );
  }

  const db = getSandboxDb();
  const providers = db.providers.filter((p) => p.ownerUserId === user.id);
  const ids = new Set(providers.map((p) => p.id));
  const locations = db.locations.filter((l) => ids.has(l.providerId));
  const chargers = db.chargers.filter((c) => ids.has(c.providerId));
  const bookings = db.bookings.filter((b) => ids.has(b.providerId));
  const pendingRequests = bookings.filter((b) => b.status === "pending_provider");

  const bal = providers.reduce(
    (acc, p) => {
      const b = deriveProviderBalance(db, p.id);
      return {
        availablePaise: acc.availablePaise + b.availablePaise,
        pendingPaise: acc.pendingPaise + b.pendingPaise,
      };
    },
    { availablePaise: 0, pendingPaise: 0 }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Provider Hub"
        title="Manage locations, chargers & earnings"
        description="Operate private wallboxes or commercial multi-bay stations under your single URJA identity."
        action={
          <Link
            href="/provider/listings/new"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-urja-ink px-4 text-sm font-medium text-white hover:bg-urja-pine"
          >
            <PlusCircle className="h-4 w-4 text-urja-accent" />
            Add charging point
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="flex items-center justify-between text-xs text-urja-muted">
            Charging points <Zap className="h-4 w-4 text-urja-ink" />
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-urja-ink">{chargers.length}</p>
          <p className="mt-0.5 text-[11px] text-urja-muted">Across {locations.length} location(s)</p>
        </Card>
        <Card className="p-4">
          <p className="flex items-center justify-between text-xs text-urja-muted">
            Pending requests <CalendarClock className="h-4 w-4 text-urja-ink" />
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-urja-ink">{pendingRequests.length}</p>
          <Link href="/provider/bookings" className="mt-0.5 inline-block text-[11px] text-urja-accent-strong">
            Review queue →
          </Link>
        </Card>
        <Card className="p-4">
          <p className="flex items-center justify-between text-xs text-urja-muted">
            Ledger available <Wallet className="h-4 w-4 text-urja-ink" />
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-urja-ink">
            {formatPaise(bal.availablePaise, true)}
          </p>
          <p className="mt-0.5 text-[11px] text-urja-muted">
            Pending: {formatPaise(bal.pendingPaise, true)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="flex items-center justify-between text-xs text-urja-muted">
            Verification <ShieldCheck className="h-4 w-4 text-urja-ink" />
          </p>
          <div className="mt-2">
            {providers[0] ? (
              <Badge tone={VERIFICATION_STATUS_META[providers[0].verificationStatus].tone}>
                {VERIFICATION_STATUS_META[providers[0].verificationStatus].label}
              </Badge>
            ) : (
              <Badge>Not created</Badge>
            )}
          </div>
          <Link href="/provider/verification" className="mt-2 inline-block text-[11px] text-urja-accent-strong">
            Open verification →
          </Link>
        </Card>
      </div>

      <Card className="p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-urja-ink">Your provider profiles</h2>
          <Link href="/provider/listings" className="text-xs font-medium text-urja-muted hover:text-urja-ink">
            Manage listings <ArrowRight className="inline h-3 w-3" />
          </Link>
        </div>
        <div className="mt-4 divide-y divide-urja-border">
          {providers.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div>
                <p className="font-semibold text-urja-ink">{p.displayName}</p>
                <p className="text-xs capitalize text-urja-muted">{p.providerType} provider</p>
              </div>
              <Badge tone={VERIFICATION_STATUS_META[p.verificationStatus].tone}>
                {VERIFICATION_STATUS_META[p.verificationStatus].label}
              </Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
