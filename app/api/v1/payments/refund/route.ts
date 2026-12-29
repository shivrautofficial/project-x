import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { errJson, okJson } from "@/lib/http/response";
import { z } from "zod";
import { logEvent, reportException } from "@/lib/observability/logger";

const refundSchema = z.object({
  paymentId: z.string().uuid(),
  outcome: z.enum(["processed", "failed"]).default("processed"),
  reason: z.string().trim().max(500).default("Booking cancelled"),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  const parsed = refundSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errJson("VALIDATION_ERROR", "Invalid refund request.", 400);
  if (!isSupabaseConfigured()) return errJson("NOT_AVAILABLE", "Sandbox refund API requires Supabase mode.", 400);

  const supabase = await createSupabaseServerClient();
  const { data: payment, error } = await supabase
    .from("payments")
    .select("*, bookings(*)")
    .eq("id", parsed.data.paymentId)
    .maybeSingle();
  if (error || !payment) return errJson("PAYMENT_NOT_FOUND", "Payment not found.", 404);
  if (payment.customer_id !== user.id) return errJson("FORBIDDEN", "You can only refund your own payment.", 403);
  if (payment.status !== "captured") return errJson("REFUND_NOT_ELIGIBLE", "Only captured payments can be refunded.", 409);
  if (payment.mode !== "sandbox") return errJson("SANDBOX_ONLY", "Real refunds are disabled in this phase.", 403);

  const { data: existing } = await supabase
    .from("refunds")
    .select("id")
    .eq("payment_id", payment.id)
    .in("status", ["pending", "processed"])
    .maybeSingle();
  if (existing) return okJson({ duplicate: true, refundId: existing.id });

  const { data: refund, error: refundError } = await supabase
    .from("refunds")
    .insert({
      payment_id: payment.id,
      booking_id: payment.booking_id,
      amount_paise: payment.amount_paise,
      reason: parsed.data.reason,
      status: parsed.data.outcome,
      gateway_refund_id: `sbx_ref_${payment.id.replace(/-/g, "").slice(0, 12)}`,
      failure_reason: parsed.data.outcome === "failed" ? "Simulated sandbox refund failure." : null,
    })
    .select("*")
    .single();
  if (refundError) {
    reportException(refundError, "payment.refund.record_failed", request, {
      route: "/api/v1/payments/refund",
      code: "REFUND_FAILED",
      status: 500,
    });
    return errJson("REFUND_FAILED", "Unable to create refund record.", 500);
  }

  await supabase.from("refund_status_history").insert({
    refund_id: refund.id,
    from_status: null,
    to_status: parsed.data.outcome,
    reason: parsed.data.reason,
  });
  if (parsed.data.outcome === "processed") {
    await supabase
      .from("payments")
      .update({ status: "refunded", updated_at: new Date().toISOString() })
      .eq("id", payment.id);
    await supabase.from("ledger_entries").insert({
      provider_id: payment.provider_id,
      booking_id: payment.booking_id,
      payment_id: payment.id,
      entry_type: "refund_debit",
      amount_paise: -payment.amount_paise,
      description: `Sandbox refund for ${payment.bookings.reference_code}`,
      status: "pending",
      origin: "sandbox_refund",
      currency: "INR",
    });
  }
  logEvent("info", "payment.refund.processed", request, {
    route: "/api/v1/payments/refund",
    operation: parsed.data.outcome,
    status: 200,
  });
  return okJson({ refund });
}
