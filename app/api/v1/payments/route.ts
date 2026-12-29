import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { canAccessAdmin } from "@/lib/permissions";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  const { searchParams } = new URL(request.url);
  const all = searchParams.get("scope") === "all";

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let paymentQuery = supabase
      .from("payments")
      .select("*, refunds(*)")
      .order("created_at", { ascending: false });
    if (all) {
      if (!canAccessAdmin(user)) return errJson("FORBIDDEN", "Admin role required.", 403);
    } else {
      paymentQuery = paymentQuery.eq("customer_id", user.id);
    }
    const { data: payments, error } = await paymentQuery;
    if (error) return errJson("PAYMENTS_LOAD_FAILED", "Unable to load payment records.", 500);
    return okJson({
      payments: payments || [],
      refunds: (payments || []).flatMap((payment) => payment.refunds || []),
    });
  }

  const db = getSandboxDb();

  if (all) {
    if (!canAccessAdmin(user)) return errJson("FORBIDDEN", "Admin role required.", 403);
    return okJson({ payments: db.payments, refunds: db.refunds });
  }

  const payments = db.payments.filter((p) => p.customerId === user.id);
  const refunds = db.refunds.filter((r) => payments.some((p) => p.id === r.paymentId));
  return okJson({ payments, refunds });
}
