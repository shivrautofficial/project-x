import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { canAccessAdmin } from "@/lib/permissions";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  if (!canAccessAdmin(user)) {
    return errJson("FORBIDDEN", "Administrator permissions required.", 403);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const [
      { data: users },
      { data: providers },
      { data: verificationRecords },
      { data: locations },
      { data: chargers },
      { data: bookings },
      { data: payments },
      { data: payouts },
      { data: reviews },
      { data: auditLogs },
    ] = await Promise.all([
      supabase.from("profiles").select("*"),
      supabase.from("providers").select("*"),
      supabase.from("verification_records").select("*"),
      supabase.from("locations").select("*"),
      supabase.from("chargers").select("*"),
      supabase.from("bookings").select("*"),
      supabase.from("payments").select("*"),
      supabase.from("payouts").select("*"),
      supabase.from("reviews").select("*"),
      supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(200),
    ]);
    return okJson({
      users: users || [],
      providers: providers || [],
      verificationRecords: verificationRecords || [],
      locations: locations || [],
      chargers: chargers || [],
      bookings: bookings || [],
      payments: payments || [],
      payouts: payouts || [],
      reviews: reviews || [],
      disputes: (bookings || []).filter((booking) => booking.status === "disputed"),
      cities: [],
      auditLogs: auditLogs || [],
      supportTickets: [],
    });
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
