import { getCurrentUser } from "@/lib/auth/session";
import { createSandboxCheckoutService, DomainError } from "@/features/bookings/service";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPaymentGateway } from "@/lib/payments/adapter";
import { logEvent, reportException } from "@/lib/observability/logger";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  const parsed = z
    .object({ bookingId: z.string().min(1) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errJson("VALIDATION_ERROR", "bookingId is required.", 400);

  const idempotencyKey = request.headers.get("Idempotency-Key") || undefined;

  try {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data: booking, error: bookingError } = await supabase
        .from("bookings")
        .select("*")
        .eq("id", parsed.data.bookingId)
        .maybeSingle();
      if (bookingError || !booking) return errJson("BOOKING_NOT_FOUND", "Booking not found.", 404);
      if (booking.customer_id !== user.id) return errJson("FORBIDDEN", "You can only pay for your own booking.", 403);
      if (booking.status !== "pending_payment") {
        return errJson("INVALID_BOOKING_STATE", `Booking is currently '${booking.status}' and cannot be checked out.`, 409);
      }
      if (idempotencyKey) {
        const { data: existing } = await supabase
          .from("payments")
          .select("*")
          .eq("idempotency_key", idempotencyKey)
          .eq("customer_id", user.id)
          .eq("booking_id", booking.id)
          .maybeSingle();
        if (existing) return okJson({ payment: existing, checkoutNote: "Idempotent checkout order returned." });
      }
      const { data: reusable } = await supabase
        .from("payments")
        .select("*")
        .eq("booking_id", booking.id)
        .in("status", ["created", "pending"])
        .maybeSingle();
      if (reusable) return okJson({ payment: reusable, checkoutNote: "Sandbox mode — no real money is charged." });

      const gateway = getPaymentGateway();
      const order = await gateway.createOrder({
        bookingId: booking.id,
        amountPaise: booking.total_amount_paise,
        currency: "INR",
        idempotencyKey,
      });
      const now = new Date();
      const { data: payment, error } = await supabase
        .from("payments")
        .insert({
          booking_id: booking.id,
          customer_id: user.id,
          provider_id: booking.provider_id,
          gateway: order.gateway,
          gateway_order_id: order.gatewayOrderId,
          mode: order.mode,
          amount_paise: order.amountPaise,
          platform_fee_paise: booking.platform_fee_paise,
          currency: order.currency,
          status: "pending",
          idempotency_key: idempotencyKey || null,
          pricing_snapshot: {
            pricingModel: booking.pricing_model,
            durationMinutes: booking.duration_minutes,
            estimatedKwh: booking.estimated_kwh,
            unitRatePaise: booking.unit_rate_paise,
            baseAmountPaise: booking.base_amount_paise,
            platformFeePaise: booking.platform_fee_paise,
            gstPaise: booking.gst_paise,
            totalAmountPaise: booking.total_amount_paise,
            providerNetPaise: booking.provider_net_paise,
          },
          timeout_at: new Date(now.getTime() + 15 * 60_000).toISOString(),
        })
        .select("*")
        .single();
      if (error) {
        if (error.code === "23505") {
          const { data: conflictPayment } = await supabase
            .from("payments")
            .select("*")
            .eq("booking_id", booking.id)
            .in("status", ["created", "pending"])
            .maybeSingle();
          if (conflictPayment) return okJson({ payment: conflictPayment, checkoutNote: "Idempotent checkout order returned." });
        }
        return errJson("CHECKOUT_ERROR", "Could not initialize sandbox checkout.", 500);
      }
      await supabase.from("payment_status_history").insert({
        payment_id: payment.id,
        from_status: null,
        to_status: "pending",
        reason: "Sandbox checkout order created.",
      });
      logEvent("info", "payment.order.created", request, {
        route: "/api/v1/payments/checkout",
        operation: "sandbox",
        status: 201,
      });
      return okJson({ payment, checkoutNote: order.checkoutNote });
    }
    const db = getSandboxDb();
    const result = await createSandboxCheckoutService({
      db,
      customer: user,
      bookingId: parsed.data.bookingId,
      idempotencyKey,
    });
    logEvent("info", "payment.order.created", request, {
      route: "/api/v1/payments/checkout",
      operation: "sandbox",
      status: 200,
    });
    return okJson(result);
  } catch (err) {
    if (err instanceof DomainError) {
      logEvent("warn", "payment.checkout.rejected", request, {
        route: "/api/v1/payments/checkout",
        code: err.code,
        status: err.status,
      });
      return errJson(err.code, err.message, err.status);
    }
    reportException(err, "payment.checkout.failed", request, {
      route: "/api/v1/payments/checkout",
      code: "CHECKOUT_ERROR",
      status: 500,
    });
    return errJson("CHECKOUT_ERROR", "Could not initialize sandbox checkout.", 500);
  }
}
