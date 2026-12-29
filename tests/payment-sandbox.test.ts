import { describe, expect, it } from "vitest";
import {
  computeHmacSignature,
  getPaymentGateway,
  verifyHmacSignature,
} from "@/lib/payments/adapter";
import { isLivePaymentsEnabled } from "@/lib/env";

describe("sandbox payment safety", () => {
  it("accepts a valid HMAC webhook signature", () => {
    const rawBody = JSON.stringify({ eventId: "test-event" });
    const signature = computeHmacSignature(rawBody, "test-secret");
    expect(verifyHmacSignature(rawBody, signature, "test-secret")).toBe(true);
  });

  it("rejects a modified or missing HMAC webhook signature", () => {
    const rawBody = JSON.stringify({ eventId: "test-event" });
    expect(verifyHmacSignature(rawBody, "invalid", "test-secret")).toBe(false);
    expect(verifyHmacSignature(rawBody, null, "test-secret")).toBe(false);
  });

  it("keeps live payments gated", () => {
    expect(isLivePaymentsEnabled()).toBe(false);
    expect(getPaymentGateway().name).toBe("sandbox");
  });

  it("creates a server-side sandbox order with the supplied amount", async () => {
    const gateway = getPaymentGateway();
    const order = await gateway.createOrder({
      bookingId: "booking-test",
      amountPaise: 12500,
      currency: "INR",
      idempotencyKey: "idem-test",
    });
    expect(order.gateway).toBe("sandbox");
    expect(order.mode).toBe("sandbox");
    expect(order.amountPaise).toBe(12500);
  });
});
