import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { isProviderCapabilityUser } from "@/lib/permissions";
import { deriveProviderBalance, getSandboxDb } from "@/lib/store/sandbox-store";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  if (!isProviderCapabilityUser(user)) {
    return errJson("FORBIDDEN", "Complete provider onboarding to access this area.", 403);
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
