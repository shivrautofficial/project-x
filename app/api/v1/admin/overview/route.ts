import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { canAccessAdmin } from "@/lib/permissions";
import { getSandboxDb } from "@/lib/store/sandbox-store";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  if (!canAccessAdmin(user)) {
    return errJson("FORBIDDEN", "Administrator permissions required.", 403);
  }

  const db = getSandboxDb();
  return okJson({
    users: db.profiles,
    providers: db.providers,
    verificationRecords: db.verificationRecords,
    locations: db.locations,
    chargers: db.chargers,
    bookings: db.bookings,
    payments: db.payments,
    payouts: db.payouts,
    reviews: db.reviews,
    disputes: db.bookings.filter((b) => b.status === "disputed"),
    cities: db.cities,
    auditLogs: db.auditLogs,
    supportTickets: db.supportTickets,
  });
}
