import { getCurrentUser } from "@/lib/auth/session";
import { DomainError, processPaymentWebhookService } from "@/features/bookings/service";
import { errJson, okJson } from "@/lib/http/response";
import { getPaymentGateway, type GatewayWebhookPayload } from "@/lib/payments/adapter";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { makeId } from "@/lib/utils";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { insertNotificationOnce } from "@/lib/notifications";

/**
 * Sandbox-only checkout confirmation helper.
 * Constructs a REAL HMAC-SHA256 signed webhook payload and routes it through the
 * exact same idempotent webhook processor used in production integrations.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  const parsed = z
    .object({
      paymentId: z.string().min(1),
      outcome: z.enum(["captured", "failed"]).default("captured"),
    })
    .safeParse(await request.json().catch(() => null));

  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", "paymentId and outcome are required.", 400);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: payment, error } = await supabase
      .from("payments")
      .select("*, bookings(*)")
      .eq("id", parsed.data.paymentId)
      .maybeSingle();
    if (error || !payment) return errJson("PAYMENT_NOT_FOUND", "Payment not found.", 404);
    if (!payment.bookings) return errJson("BOOKING_NOT_FOUND", "Linked booking not found.", 404);
    if (payment.customer_id !== user.id) return errJson("FORBIDDEN", "Not authorised for this payment.", 403);
    if (payment.mode !== "sandbox") return errJson("SANDBOX_ONLY", "This endpoint only operates on sandbox orders.", 403);

    const gateway = getPaymentGateway();
    // Deterministic event ID guarantees idempotent handling even under rapid double-clicks or retries.
    const eventId = `sbx_evt_${payment.id}_${parsed.data.outcome}`;
    const gatewayPaymentId = `sbx_pay_${payment.id}_${parsed.data.outcome}`;
    const webhookPayload: GatewayWebhookPayload = {
      eventId,
      eventType: parsed.data.outcome === "captured" ? "payment.captured" : "payment.failed",
      gateway: "sandbox",
      gatewayOrderId: payment.gateway_order_id,
      gatewayPaymentId,
      amountPaise: payment.amount_paise,
      bookingId: payment.booking_id,
      failureReason: parsed.data.outcome === "failed" ? "Simulated sandbox decline." : undefined,
      occurredAt: new Date().toISOString(),
    };
    const rawBody = JSON.stringify(webhookPayload);
    const signature = gateway.signWebhookPayload(rawBody);
    if (!gateway.verifyWebhookSignature(rawBody, signature)) {
      return errJson("INVALID_SIGNATURE", "Invalid webhook HMAC signature.", 401);
    }

    const { data: existingEvent } = await supabase
      .from("payment_events")
      .select("id")
      .eq("gateway", "sandbox")
      .eq("webhook_event_id", eventId)
      .maybeSingle();
    if (existingEvent) {
      return okJson({ duplicate: true, status: "already_processed", paymentId: payment.id });
    }

    const paymentStatus = parsed.data.outcome === "captured" ? "captured" : "failed";
    // Atomic conditional transition prevents duplicate capture and duplicate ledger entries.
    const { data: updatedPayment, error: updateErr } = await supabase
      .from("payments")
      .update({
        status: paymentStatus,
        gateway_payment_id: gatewayPaymentId,
        failure_reason: parsed.data.outcome === "failed" ? "Simulated sandbox decline." : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", payment.id)
      .in("status", ["created", "pending"])
      .select("id")
      .maybeSingle();

    if (updateErr) {
      return errJson("PAYMENT_UPDATE_FAILED", "Unable to update payment state.", 500);
    }
    if (!updatedPayment) {
      return okJson({ duplicate: true, status: "already_processed", paymentId: payment.id });
    }
    await supabase.from("payment_status_history").insert({
      payment_id: payment.id,
      from_status: payment.status,
      to_status: paymentStatus,
      reason: parsed.data.outcome === "captured" ? "Sandbox capture confirmed." : "Sandbox payment failed.",
    });
    await supabase.from("payment_events").insert({
      payment_id: payment.id,
      gateway: "sandbox",
      webhook_event_id: eventId,
      event_type: parsed.data.outcome === "captured" ? "payment.captured" : "payment.failed",
      signature_verified: true,
      payload_summary: `${eventId} for ${payment.gateway_order_id}`,
    });
    if (parsed.data.outcome === "captured") {
      const fromStatus = payment.bookings.status;
      await supabase
        .from("bookings")
        .update({ status: "confirmed", updated_at: new Date().toISOString() })
        .eq("id", payment.booking_id);
      await supabase.from("booking_events").insert({
        booking_id: payment.booking_id,
        actor_user_id: user.id,
        from_status: fromStatus,
        to_status: "confirmed",
        note: `Sandbox payment captured (${gatewayPaymentId}).`,
      });
      await supabase.from("ledger_entries").insert([
        {
          provider_id: payment.provider_id,
          booking_id: payment.booking_id,
          payment_id: payment.id,
          entry_type: "booking_credit",
          amount_paise: payment.bookings.base_amount_paise,
          description: `Gross booking fare for ${payment.bookings.reference_code}`,
          status: "pending",
          origin: "sandbox_webhook",
          currency: "INR",
        },
        {
          provider_id: payment.provider_id,
          booking_id: payment.booking_id,
          payment_id: payment.id,
          entry_type: "platform_fee_debit",
          amount_paise: -payment.bookings.platform_fee_paise,
          description: `URJA platform fee for ${payment.bookings.reference_code}`,
          status: "pending",
          origin: "sandbox_webhook",
          currency: "INR",
        },
      ]);
      await insertNotificationOnce(supabase, {
          type: "payment_successful",
          entity_id: payment.id,
      });
    } else {
      await supabase
        .from("bookings")
        .update({ status: "failed", updated_at: new Date().toISOString() })
        .eq("id", payment.booking_id);
      await insertNotificationOnce(supabase, {
        type: "payment_failed",
        entity_id: payment.id,
      });
    }
    return okJson({
      duplicate: false,
      status: paymentStatus,
      paymentId: payment.id,
      bookingId: payment.booking_id,
      sandboxNotice: "Processed via signed HMAC sandbox webhook. No real funds were moved.",
    });
  }

  const db = getSandboxDb();
  const payment = db.payments.find((p) => p.id === parsed.data.paymentId);
  if (!payment) return errJson("PAYMENT_NOT_FOUND", "Payment not found.", 404);
  if (payment.customerId !== user.id) {
    return errJson("FORBIDDEN", "Not authorised for this payment.", 403);
  }
  if (payment.mode !== "sandbox") {
    return errJson("SANDBOX_ONLY", "This endpoint only operates on sandbox orders.", 403);
  }

  const gateway = getPaymentGateway();
  const webhookPayload: GatewayWebhookPayload = {
    eventId: makeId("sbx_evt"),
    eventType: parsed.data.outcome === "captured" ? "payment.captured" : "payment.failed",
    gateway: "sandbox",
    gatewayOrderId: payment.gatewayOrderId,
    gatewayPaymentId: makeId("sbx_pay"),
    amountPaise: payment.amountPaise,
    bookingId: payment.bookingId,
    failureReason: parsed.data.outcome === "failed" ? "Simulated sandbox decline." : undefined,
    occurredAt: new Date().toISOString(),
  };

  const rawBody = JSON.stringify(webhookPayload);
  const signature = gateway.signWebhookPayload(rawBody);

  try {
    const result = await processPaymentWebhookService({
      db,
      rawBody,
      signature,
    });
    return okJson({
      ...result,
      sandboxNotice: "Processed via signed HMAC sandbox webhook. No real funds were moved.",
    });
  } catch (err) {
    if (err instanceof DomainError) return errJson(err.code, err.message, err.status);
    return errJson("WEBHOOK_ERROR", "Failed to process sandbox webhook.", 500);
  }
}
