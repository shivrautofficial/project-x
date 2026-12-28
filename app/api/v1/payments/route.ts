import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { canAccessAdmin } from "@/lib/permissions";
import { getSandboxDb } from "@/lib/store/sandbox-store";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  const { searchParams } = new URL(request.url);
  const all = searchParams.get("scope") === "all";
  const db = getSandboxDb();

  if (all) {
    if (!canAccessAdmin(user)) return errJson("FORBIDDEN", "Admin role required.", 403);
    return okJson({ payments: db.payments, refunds: db.refunds });
  }

  const payments = db.payments.filter((p) => p.customerId === user.id);
  const refunds = db.refunds.filter((r) => payments.some((p) => p.id === r.paymentId));
  return okJson({ payments, refunds });
}
