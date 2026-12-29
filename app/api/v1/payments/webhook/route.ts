import { DomainError, processPaymentWebhookService } from "@/features/bookings/service";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getPaymentGateway, type GatewayWebhookPayload } from "@/lib/payments/adapter";
import { insertNotificationOnce } from "@/lib/notifications";
import { logEvent, reportException } from "@/lib/observability/logger";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature =
    request.headers.get("x-urja-signature") ||
    request.headers.get("x-razorpay-signature") ||
    request.headers.get("stripe-signature");

  try {
    if (isSupabaseConfigured()) {
      const gateway = getPaymentGateway();
      if (!gateway.verifyWebhookSignature(rawBody, signature)) {
        throw new DomainError("INVALID_SIGNATURE", "Invalid webhook HMAC signature.", 401);
      }
      let payload: GatewayWebhookPayload;
      try {
        payload = JSON.parse(rawBody) as GatewayWebhookPayload;
      } catch {
        throw new DomainError("INVALID_PAYLOAD", "Malformed webhook JSON body.", 400);
      }
      const supabase = createSupabaseAdminClient();
      const { data: existing } = await supabase
        .from("payment_events")
        .select("id,payment_id")
        .eq("gateway", payload.gateway)
        .eq("webhook_event_id", payload.eventId)
        .maybeSingle();
      if (existing) return okJson({ duplicate: true, status: "already_processed", paymentId: existing.payment_id });

      const { data: payment } = await supabase
        .from("payments")
        .select("*, bookings(*)")
        .eq("gateway_order_id", payload.gatewayOrderId)
        .maybeSingle();
      if (!payment) throw new DomainError("PAYMENT_NOT_FOUND", "Payment order not found.", 404);
      if (payload.bookingId !== payment.booking_id) throw new DomainError("PAYMENT_BOOKING_MISMATCH", "Payment is not associated with this booking.", 409);
      if (payload.amountPaise !== payment.amount_paise) throw new DomainError("PAYMENT_AMOUNT_MISMATCH", "Webhook amount does not match payment snapshot.", 409);

      const now = new Date().toISOString();
      if (payload.eventType === "payment.captured") {
        if (payment.bookings.status !== "pending_payment") {
          throw new DomainError(
            "PAYMENT_BOOKING_STATE_MISMATCH",
            "A captured payment cannot confirm a booking that is no longer awaiting payment.",
            409
          );
        }
        const { error: paymentUpdateError } = await supabase.from("payments").update({
          status: "captured",
          gateway_payment_id: payload.gatewayPaymentId,
          updated_at: now,
        }).eq("id", payment.id);
        if (paymentUpdateError) {
          throw new DomainError("PAYMENT_UPDATE_FAILED", "Unable to record captured payment.", 500);
        }
        await supabase.from("payment_status_history").insert({
          payment_id: payment.id,
          from_status: payment.status,
          to_status: "captured",
          reason: "Gateway capture webhook.",
        });
        const { data: confirmedBooking, error: bookingUpdateError } = await supabase
          .from("bookings")
          .update({ status: "confirmed", updated_at: now })
          .eq("id", payment.booking_id)
          .eq("status", "pending_payment")
          .select("id")
          .maybeSingle();
        if (bookingUpdateError || !confirmedBooking) {
          throw new DomainError("BOOKING_CONFIRM_FAILED", "Payment was captured but booking confirmation failed; reconciliation is required.", 409);
        }
        await supabase.from("booking_events").insert({
          booking_id: payment.booking_id,
          from_status: "pending_payment",
          to_status: "confirmed",
          note: `Payment captured (${payload.gatewayPaymentId}).`,
        });
      } else if (payload.eventType === "payment.failed") {
        await supabase.from("payments").update({
          status: "failed",
          gateway_payment_id: payload.gatewayPaymentId,
          failure_reason: payload.failureReason || "Payment failed.",
          updated_at: now,
        }).eq("id", payment.id);
        await supabase.from("payment_status_history").insert({
          payment_id: payment.id,
          from_status: payment.status,
          to_status: "failed",
          reason: payload.failureReason || "Payment failed.",
        });
        if (payment.bookings.status === "pending_payment") {
          await supabase.from("bookings").update({ status: "failed", updated_at: now }).eq("id", payment.booking_id);
        }
      }
      await supabase.from("payment_events").insert({
        payment_id: payment.id,
        gateway: payload.gateway,
        webhook_event_id: payload.eventId,
        event_type: payload.eventType,
        signature_verified: true,
        payload_summary: `${payload.eventType} for ${payload.gatewayOrderId}`,
      });
      if (payload.eventType === "payment.captured" || payload.eventType === "payment.failed") {
        await insertNotificationOnce(supabase, {
          type: payload.eventType === "payment.captured" ? "payment_successful" : "payment_failed",
          entity_id: payment.id,
        });
      }
      logEvent("info", "payment.webhook.processed", request, {
        route: "/api/v1/payments/webhook",
        operation: payload.eventType,
        status: 200,
      });
      return okJson({ duplicate: false, status: payload.eventType === "payment.captured" ? "captured" : "failed", paymentId: payment.id, bookingId: payment.booking_id });
    }
    const db = getSandboxDb();
    const result = await processPaymentWebhookService({
      db,
      rawBody,
      signature,
    });
    logEvent("info", "payment.webhook.processed", request, {
      route: "/api/v1/payments/webhook",
      operation: result.status,
      status: 200,
    });
    return okJson(result);
  } catch (err) {
    if (err instanceof DomainError) {
      logEvent("warn", "payment.webhook.rejected", request, {
        route: "/api/v1/payments/webhook",
        code: err.code,
        status: err.status,
      });
      return errJson(err.code, err.message, err.status);
    }
    reportException(err, "payment.webhook.failed", request, {
      route: "/api/v1/payments/webhook",
      code: "WEBHOOK_ERROR",
      status: 500,
    });
    return errJson("WEBHOOK_ERROR", "Webhook processing failed.", 500);
  }
}
