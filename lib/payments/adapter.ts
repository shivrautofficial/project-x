import crypto from "crypto";
import { getPaymentMode, getWebhookSecret, isLivePaymentsEnabled } from "@/lib/env";
import { makeId } from "@/lib/utils";

export interface GatewayOrderInput {
  bookingId: string;
  amountPaise: number;
  currency: "INR";
  idempotencyKey?: string;
}

export interface GatewayOrderResult {
  gateway: "sandbox" | "razorpay" | "stripe";
  mode: "sandbox" | "live";
  gatewayOrderId: string;
  amountPaise: number;
  currency: "INR";
  checkoutNote: string;
}

export interface GatewayWebhookPayload {
  eventId: string;
  eventType: "payment.captured" | "payment.failed" | "refund.processed";
  gateway: "sandbox" | "razorpay" | "stripe";
  gatewayOrderId: string;
  gatewayPaymentId: string;
  amountPaise: number;
  bookingId: string;
  failureReason?: string;
  occurredAt: string;
}

export interface PaymentGatewayAdapter {
  readonly name: "sandbox" | "razorpay" | "stripe";
  createOrder(input: GatewayOrderInput): Promise<GatewayOrderResult>;
  verifyWebhookSignature(rawBody: string, signature: string | null): boolean;
  signWebhookPayload(rawBody: string): string;
}

export function computeHmacSignature(rawBody: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

export function verifyHmacSignature(
  rawBody: string,
  signature: string | null,
  secret: string
): boolean {
  if (!signature) return false;
  const expected = computeHmacSignature(rawBody, secret);
  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

class SandboxPaymentGateway implements PaymentGatewayAdapter {
  readonly name = "sandbox" as const;

  async createOrder(input: GatewayOrderInput): Promise<GatewayOrderResult> {
    if (input.amountPaise <= 0) {
      throw new Error("Order amount must be greater than zero.");
    }
    return {
      gateway: "sandbox",
      mode: "sandbox",
      gatewayOrderId: makeId("sbx_ord"),
      amountPaise: input.amountPaise,
      currency: input.currency,
      checkoutNote:
        "Sandbox mode — no real money is charged. Live payments remain disabled until compliance approval.",
    };
  }

  signWebhookPayload(rawBody: string): string {
    return computeHmacSignature(rawBody, getWebhookSecret());
  }

  verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
    return verifyHmacSignature(rawBody, signature, getWebhookSecret());
  }
}

/**
 * Returns the configured payment gateway adapter.
 * Live gateways are strictly blocked unless BOTH PAYMENTS_MODE=live AND
 * ENABLE_LIVE_PAYMENTS=true are explicitly configured AND credentials exist.
 */
export function getPaymentGateway(): PaymentGatewayAdapter {
  const mode = getPaymentMode();
  if (mode === "live" && isLivePaymentsEnabled()) {
    throw new Error(
      "Live payment gateway adapter is intentionally gated pending provider onboarding and legal/RBI compliance review."
    );
  }
  return new SandboxPaymentGateway();
}
