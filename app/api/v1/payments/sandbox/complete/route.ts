import { getCurrentUser } from "@/lib/auth/session";
import { DomainError, processPaymentWebhookService } from "@/features/bookings/service";
import { errJson, okJson } from "@/lib/http/response";
import { getPaymentGateway, type GatewayWebhookPayload } from "@/lib/payments/adapter";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { makeId } from "@/lib/utils";
import { z } from "zod";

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
