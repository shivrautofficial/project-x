import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { isProviderCapabilityUser } from "@/lib/permissions";
import { deriveProviderBalance, getSandboxDb } from "@/lib/store/sandbox-store";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  if (!isProviderCapabilityUser(user)) {
    return errJson("FORBIDDEN", "Complete provider onboarding to access this area.", 403);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const [{ data: providers }, { data: verificationRecords }] = await Promise.all([
      supabase.from("providers").select("*").eq("owner_user_id", user.id),
      supabase
        .from("verification_records")
        .select("*")
        .eq("submitted_by_user_id", user.id)
        .order("submitted_at", { ascending: false }),
    ]);
    const providerIds = (providers || []).map((provider) => provider.id);
    const locationsResult = providerIds.length
      ? await supabase.from("locations").select("*").in("provider_id", providerIds)
      : { data: [] as unknown[] };
    const chargersResult = providerIds.length
      ? await supabase.from("chargers").select("*").in("provider_id", providerIds)
      : { data: [] as Record<string, unknown>[] };
    const bookingsResult = providerIds.length
      ? await supabase.from("bookings").select("*").in("provider_id", providerIds)
      : { data: [] as unknown[] };
    const ledgerResult = providerIds.length
      ? await supabase.from("ledger_entries").select("*").in("provider_id", providerIds)
      : { data: [] as unknown[] };
    const payoutsResult = providerIds.length
      ? await supabase.from("payouts").select("*").in("provider_id", providerIds)
      : { data: [] as unknown[] };
    const chargerRows = (chargersResult.data || []) as Array<{
      id: string;
      max_power_kw: number | string;
      provider_id: string;
      location_id: string;
      [key: string]: unknown;
    }>;
    const availabilityResult = chargerRows.length
      ? await supabase
          .from("availability_rules")
          .select("*")
          .in("charger_id", chargerRows.map((charger) => charger.id))
      : { data: [] as unknown[] };
    return okJson({
      providers: providers || [],
      locations: locationsResult.data || [],
      chargers: chargerRows.map((charger) => ({
        ...charger,
        maxPowerKw: Number(charger.max_power_kw),
        providerId: charger.provider_id,
        locationId: charger.location_id,
      })),
      bookings: bookingsResult.data || [],
      reviews: [],
      verificationRecords: verificationRecords || [],
      ledgerEntries: ledgerResult.data || [],
      payouts: payoutsResult.data || [],
      balance: { availablePaise: 0, pendingPaise: 0, totalEarnedPaise: 0, totalFeesPaise: 0, totalPaidOutPaise: 0 },
      availabilityRules: ((availabilityResult.data || []) as Array<{
        id: string;
        charger_id: string;
        day_of_week: number;
        start_minute: number;
        end_minute: number;
        is_available: boolean;
      }>).map((rule) => ({
        id: rule.id,
        chargerId: rule.charger_id,
        dayOfWeek: rule.day_of_week,
        startMinute: rule.start_minute,
        endMinute: rule.end_minute,
        isAvailable: rule.is_available,
      })),
    });
  }

  const db = getSandboxDb();
  const providers = db.providers.filter((p) => p.ownerUserId === user.id);
  const providerIds = new Set(providers.map((p) => p.id));

  const locations = db.locations.filter((l) => providerIds.has(l.providerId));
  const chargers = db.chargers.filter((c) => providerIds.has(c.providerId));
  const bookings = db.bookings.filter((b) => providerIds.has(b.providerId));
  const reviews = db.reviews.filter((r) => providerIds.has(r.providerId));
  const verificationRecords = db.verificationRecords.filter((v) => providerIds.has(v.providerId));
  const ledgerEntries = db.ledgerEntries.filter((l) => providerIds.has(l.providerId));
  const payouts = db.payouts.filter((p) => providerIds.has(p.providerId));

  const combinedBalance = providers.reduce(
    (acc, p) => {
      const b = deriveProviderBalance(db, p.id);
      return {
        availablePaise: acc.availablePaise + b.availablePaise,
        pendingPaise: acc.pendingPaise + b.pendingPaise,
        totalEarnedPaise: acc.totalEarnedPaise + b.totalEarnedPaise,
        totalFeesPaise: acc.totalFeesPaise + b.totalFeesPaise,
        totalPaidOutPaise: acc.totalPaidOutPaise + b.totalPaidOutPaise,
      };
    },
    { availablePaise: 0, pendingPaise: 0, totalEarnedPaise: 0, totalFeesPaise: 0, totalPaidOutPaise: 0 }
  );

  return okJson({
    providers,
    locations,
    chargers,
    bookings,
    reviews,
    verificationRecords,
    ledgerEntries,
    payouts,
    balance: combinedBalance,
    availabilityRules: db.availabilityRules.filter((r) =>
      chargers.some((c) => c.id === r.chargerId)
    ),
  });
}
