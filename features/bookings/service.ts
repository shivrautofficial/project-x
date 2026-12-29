import {
  assertValidBookingTransition,
  computeHoldExpiryIso,
  computeManualRequestExpiryIso,
  computePaymentDeadlineIso,
  isSlotWithinAvailability,
} from "@/features/bookings/state-machine";
import { calculateBookingPricing } from "@/features/bookings/pricing";
import { evaluateCompatibility } from "@/features/vehicles/compatibility";
import {
  appendAuditLog,
  appendNotification,
  hasOverlappingBlockingBooking,
  persistSandboxDb,
  sweepExpiredBookings,
  withChargerLock,
} from "@/lib/store/sandbox-store";
import type { SandboxDatabase } from "@/lib/store/seed-data";
import {
  getPaymentGateway,
  type GatewayWebhookPayload,
} from "@/lib/payments/adapter";
import { canManageProvider } from "@/lib/permissions";
import { makeId, makeReferenceCode } from "@/lib/utils";
import type { Booking, ChargingSession, Payment, Profile } from "@/types/domain";

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400
  ) {
    super(message);
  }
}

export async function createBookingService(args: {
  db: SandboxDatabase;
  customer: Profile;
  chargerId: string;
  vehicleId: string;
  startTime: string;
  endTime: string;
  notes?: string;
}): Promise<{ booking: Booking; chargerName: string }> {
  const { db, customer, chargerId, vehicleId, startTime, endTime, notes } = args;

  return withChargerLock(chargerId, async () => {
    sweepExpiredBookings(db);

    const charger = db.chargers.find((c) => c.id === chargerId);
    if (!charger) throw new DomainError("CHARGER_NOT_FOUND", "Charger not found.", 404);
    if (charger.status !== "active") {
      throw new DomainError("CHARGER_UNAVAILABLE", "This charger is currently unavailable.", 409);
    }

    const provider = db.providers.find((p) => p.id === charger.providerId);
    if (!provider || provider.verificationStatus === "suspended") {
      throw new DomainError(
        "PROVIDER_SUSPENDED",
        "This charging provider is currently suspended and cannot accept new bookings.",
        409
      );
    }

    const vehicle = db.vehicles.find((v) => v.id === vehicleId && v.userId === customer.id);
    if (!vehicle) {
      throw new DomainError("VEHICLE_NOT_FOUND", "Select one of your saved vehicles.", 404);
    }

    const startMs = Date.parse(startTime);
    const endMs = Date.parse(endTime);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      throw new DomainError("INVALID_WINDOW", "End time must be after start time.", 400);
    }

    const durationMinutes = Math.round((endMs - startMs) / 60_000);
    if (durationMinutes < charger.minSlotMinutes || durationMinutes > charger.maxSlotMinutes) {
      throw new DomainError(
        "INVALID_DURATION",
        `Slot duration must be between ${charger.minSlotMinutes} and ${charger.maxSlotMinutes} minutes.`,
        400
      );
    }

    const compatibility = evaluateCompatibility(vehicle, charger);
    if (!compatibility.compatible) {
      throw new DomainError(
        "INCOMPATIBLE_VEHICLE",
        compatibility.reasons.join(" "),
        422
      );
    }

    const rules = db.availabilityRules.filter((r) => r.chargerId === charger.id);
    const exceptions = db.availabilityExceptions.filter((e) => e.chargerId === charger.id);
    const availCheck = isSlotWithinAvailability({
      startTimeIso: startTime,
      endTimeIso: endTime,
      rules,
      exceptions,
    });
    if (!availCheck.ok) {
      throw new DomainError("OUTSIDE_AVAILABILITY", availCheck.reason || "Slot unavailable.", 409);
    }

    const conflict = hasOverlappingBlockingBooking(db, charger.id, startTime, endTime);
    if (conflict) {
      throw new DomainError(
        "SLOT_CONFLICT",
        "This charging slot overlaps with an existing reservation or hold. Please choose another time.",
        409
      );
    }

    const pricing = calculateBookingPricing({
      charger,
      durationMinutes,
      effectivePowerKw: compatibility.effectivePowerKw,
    });

    const nowIso = new Date().toISOString();
    const isInstant = charger.bookingMode === "instant";
    const status = isInstant ? "pending_payment" : "pending_provider";

    const booking: Booking = {
      id: makeId("bkg"),
      referenceCode: makeReferenceCode("URJ"),
      customerId: customer.id,
      providerId: provider.id,
      chargerId: charger.id,
      locationId: charger.locationId,
      vehicleId: vehicle.id,
      bookingMode: charger.bookingMode,
      status,
      startTime,
      endTime,
      pricing,
      holdExpiresAt: isInstant ? computeHoldExpiryIso() : undefined,
      paymentDeadlineAt: isInstant ? computeHoldExpiryIso() : undefined,
      requestExpiresAt: isInstant ? undefined : computeManualRequestExpiryIso(),
      notes,
      isDemo: Boolean(charger.isDemo || customer.isDemo),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.bookings.unshift(booking);
    db.bookingEvents.push({
      id: makeId("bev"),
      bookingId: booking.id,
      actorUserId: customer.id,
      toStatus: status,
      note: isInstant
        ? "Instant booking hold created; awaiting sandbox payment."
        : "Manual booking request submitted to provider.",
      createdAt: nowIso,
    });

    appendNotification(db, {
      userId: provider.ownerUserId,
      type: "booking_requested",
      title: isInstant ? "New instant booking hold" : "New booking request",
      body: `${booking.referenceCode} requested for ${charger.name}.`,
      href: `/provider/bookings/${booking.id}`,
      channel: "in_app",
      deliveryStatus: "delivered",
    });

    appendAuditLog(db, {
      actorUserId: customer.id,
      actorRole: customer.capabilities.join(","),
      action: "booking.created",
      entityType: "booking",
      entityId: booking.id,
      metadata: { chargerId: charger.id, mode: charger.bookingMode, totalPaise: pricing.totalAmountPaise },
    });

    persistSandboxDb();
    return { booking, chargerName: charger.name };
  });
}

export async function performBookingActionService(args: {
  db: SandboxDatabase;
  actor: Profile;
  bookingId: string;
  action: "accept" | "decline" | "cancel" | "start_session" | "complete_session" | "dispute";
  reason?: string;
  meterStartKwh?: number;
  meterEndKwh?: number;
  energyDeliveredKwh?: number;
}): Promise<{ booking: Booking; session?: ChargingSession }> {
  const { db, actor, bookingId, action, reason, meterStartKwh, meterEndKwh, energyDeliveredKwh } = args;
  sweepExpiredBookings(db);

  const booking = db.bookings.find((b) => b.id === bookingId);
  if (!booking) throw new DomainError("BOOKING_NOT_FOUND", "Booking not found.", 404);

  return withChargerLock(booking.chargerId, async () => {
    const provider = db.providers.find((p) => p.id === booking.providerId);
    const isCustomer = booking.customerId === actor.id;
    const isProvider = canManageProvider(actor, provider);
    const isAdmin = actor.capabilities.includes("admin") || actor.capabilities.includes("staff");

    if (!isCustomer && !isProvider && !isAdmin) {
      throw new DomainError("FORBIDDEN", "You do not have permission to modify this booking.", 403);
    }

    const fromStatus = booking.status;
    const nowIso = new Date().toISOString();
    let session: ChargingSession | undefined;

    if (action === "accept") {
      if (!isProvider && !isAdmin) {
        throw new DomainError("FORBIDDEN", "Only the hosting provider can accept requests.", 403);
      }
      if (provider?.verificationStatus === "suspended") {
        throw new DomainError("PROVIDER_SUSPENDED", "Suspended providers cannot accept bookings.", 409);
      }
      const charger = db.chargers.find((c) => c.id === booking.chargerId);
      if (!charger || charger.status !== "active") {
        throw new DomainError(
          "CHARGER_UNAVAILABLE",
          "Charger is no longer available; decline this request instead.",
          409
        );
      }
      const overlap = hasOverlappingBlockingBooking(
        db,
        booking.chargerId,
        booking.startTime,
        booking.endTime,
        booking.id
      );
      if (overlap) {
        throw new DomainError(
          "SLOT_CONFLICT",
          "Another confirmed reservation already covers this slot.",
          409
        );
      }
      assertValidBookingTransition(fromStatus, "pending_payment");
      booking.status = "pending_payment";
      booking.paymentDeadlineAt = computePaymentDeadlineIso();
      booking.updatedAt = nowIso;

      appendNotification(db, {
        userId: booking.customerId,
        type: "booking_accepted",
        title: "Booking request accepted",
        body: `${booking.referenceCode} was accepted. Complete sandbox payment before the deadline to confirm.`,
        href: `/app/bookings/${booking.id}`,
        channel: "in_app",
        deliveryStatus: "delivered",
      });
    } else if (action === "decline") {
      if (!isProvider && !isAdmin) {
        throw new DomainError("FORBIDDEN", "Only the hosting provider can decline requests.", 403);
      }
      assertValidBookingTransition(fromStatus, "rejected");
      booking.status = "rejected";
      booking.cancellationReason = reason;
      booking.updatedAt = nowIso;

      appendNotification(db, {
        userId: booking.customerId,
        type: "booking_declined",
        title: "Booking request declined",
        body: `${booking.referenceCode} was declined by the provider.${reason ? ` Reason: ${reason}` : ""}`,
        href: `/app/bookings/${booking.id}`,
        channel: "in_app",
        deliveryStatus: "delivered",
      });
    } else if (action === "cancel") {
      assertValidBookingTransition(fromStatus, "cancelled");
      booking.status = "cancelled";
      booking.cancellationReason = reason || "Cancelled by user";
      booking.updatedAt = nowIso;

      // Record refund record if a captured payment exists (sandbox workflow)
      const capturedPayment = db.payments.find(
        (p) => p.bookingId === booking.id && p.status === "captured"
      );
      if (capturedPayment) {
        capturedPayment.status = "refunded";
        capturedPayment.updatedAt = nowIso;
        db.refunds.unshift({
          id: makeId("ref"),
          paymentId: capturedPayment.id,
          bookingId: booking.id,
          amountPaise: capturedPayment.amountPaise,
          reason: booking.cancellationReason,
          status: "processed",
          createdAt: nowIso,
        });
        db.ledgerEntries.unshift({
          id: makeId("ldg"),
          providerId: booking.providerId,
          bookingId: booking.id,
          paymentId: capturedPayment.id,
          entryType: "refund_debit",
          amountPaise: -booking.pricing.providerNetPaise,
          description: `Refund reversal for cancelled booking ${booking.referenceCode}`,
          status: "available",
          createdAt: nowIso,
        });
      }

      const recipient = isCustomer && provider ? provider.ownerUserId : booking.customerId;
      appendNotification(db, {
        userId: recipient,
        type: "booking_cancelled",
        title: "Booking cancelled",
        body: `${booking.referenceCode} has been cancelled.`,
        href: isCustomer ? `/provider/bookings/${booking.id}` : `/app/bookings/${booking.id}`,
        channel: "in_app",
        deliveryStatus: "delivered",
      });
    } else if (action === "start_session") {
      if (!isProvider && !isAdmin) {
        throw new DomainError("FORBIDDEN", "Only the provider or admin can start the charging session.", 403);
      }
      assertValidBookingTransition(fromStatus, "in_progress");
      booking.status = "in_progress";
      booking.updatedAt = nowIso;

      session = {
        id: makeId("ses"),
        bookingId: booking.id,
        chargerId: booking.chargerId,
        startedAt: nowIso,
        meterStartKwh: meterStartKwh ?? null,
        meterEndKwh: null,
        energyDeliveredKwh: null,
        verificationSource: isAdmin ? "admin_validated" : "provider_confirmed",
        confirmedByUserId: actor.id,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      db.chargingSessions.unshift(session);
    } else if (action === "complete_session") {
      if (!isProvider && !isAdmin) {
        throw new DomainError("FORBIDDEN", "Only the provider or admin can confirm session completion.", 403);
      }
      assertValidBookingTransition(fromStatus, "completed");
      booking.status = "completed";
      booking.updatedAt = nowIso;

      session = db.chargingSessions.find((s) => s.bookingId === booking.id);
      if (!session) {
        session = {
          id: makeId("ses"),
          bookingId: booking.id,
          chargerId: booking.chargerId,
          startedAt: booking.startTime,
          verificationSource: isAdmin ? "admin_validated" : "provider_confirmed",
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        db.chargingSessions.unshift(session);
      }
      session.endedAt = nowIso;
      session.meterEndKwh = meterEndKwh ?? session.meterEndKwh ?? null;
      // Never invent energy figures: store ONLY explicitly provided meter/energy readings.
      if (energyDeliveredKwh !== undefined) {
        session.energyDeliveredKwh = energyDeliveredKwh;
      } else if (
        meterStartKwh !== undefined &&
        meterEndKwh !== undefined &&
        meterEndKwh >= meterStartKwh
      ) {
        session.energyDeliveredKwh = Math.round((meterEndKwh - meterStartKwh) * 100) / 100;
      }
      session.confirmedByUserId = actor.id;
      session.updatedAt = nowIso;

      // Move pending ledger credit for this booking to available balance
      for (const entry of db.ledgerEntries) {
        if (entry.bookingId === booking.id && entry.status === "pending") {
          entry.status = "available";
        }
      }

      appendNotification(db, {
        userId: booking.customerId,
        type: "booking_confirmed",
        title: "Charging session completed",
        body: `You can now leave a verified review for ${booking.referenceCode}.`,
        href: `/app/bookings/${booking.id}`,
        channel: "in_app",
        deliveryStatus: "delivered",
      });
    } else if (action === "dispute") {
      assertValidBookingTransition(fromStatus, "disputed");
      booking.status = "disputed";
      booking.disputeReason = reason || "Dispute opened";
      booking.updatedAt = nowIso;
    }

    db.bookingEvents.push({
      id: makeId("bev"),
      bookingId: booking.id,
      actorUserId: actor.id,
      fromStatus,
      toStatus: booking.status,
      note: reason || `Action '${action}' executed.`,
      createdAt: nowIso,
    });

    appendAuditLog(db, {
      actorUserId: actor.id,
      actorRole: actor.capabilities.join(","),
      action: `booking.${action}`,
      entityType: "booking",
      entityId: booking.id,
      metadata: { fromStatus, toStatus: booking.status },
    });

    persistSandboxDb();
    return { booking, session };
  });
}

export async function createSandboxCheckoutService(args: {
  db: SandboxDatabase;
  customer: Profile;
  bookingId: string;
  idempotencyKey?: string;
}): Promise<{ payment: Payment; checkoutNote: string }> {
  const { db, customer, bookingId, idempotencyKey } = args;
  sweepExpiredBookings(db);

  const booking = db.bookings.find((b) => b.id === bookingId);
  if (!booking) throw new DomainError("BOOKING_NOT_FOUND", "Booking not found.", 404);
  if (booking.customerId !== customer.id) {
    throw new DomainError("FORBIDDEN", "You can only pay for your own booking.", 403);
  }
  if (booking.status !== "pending_payment") {
    throw new DomainError(
      "INVALID_BOOKING_STATE",
      `Booking is currently '${booking.status}' and cannot be checked out.`,
      409
    );
  }

  if (idempotencyKey) {
    const existing = db.payments.find((p) => p.idempotencyKey === idempotencyKey);
    if (existing) {
      return {
        payment: existing,
        checkoutNote: "Idempotent checkout order returned.",
      };
    }
  }

  const reusable = db.payments.find(
    (p) => p.bookingId === booking.id && (p.status === "created" || p.status === "pending")
  );
  if (reusable) {
    return {
      payment: reusable,
      checkoutNote: "Sandbox mode — no real money is charged.",
    };
  }

  const gateway = getPaymentGateway();
  const order = await gateway.createOrder({
    bookingId: booking.id,
    amountPaise: booking.pricing.totalAmountPaise,
    currency: "INR",
    idempotencyKey,
  });

  const nowIso = new Date().toISOString();
  const payment: Payment = {
    id: makeId("pay"),
    bookingId: booking.id,
    customerId: customer.id,
    providerId: booking.providerId,
    gateway: order.gateway,
    gatewayOrderId: order.gatewayOrderId,
    mode: order.mode,
    amountPaise: order.amountPaise,
    platformFeePaise: booking.pricing.platformFeePaise,
    currency: order.currency,
    status: "pending",
    idempotencyKey,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.payments.unshift(payment);
  persistSandboxDb();
  return { payment, checkoutNote: order.checkoutNote };
}

/**
 * Processes a signed payment gateway webhook idempotently.
 * Handles duplicate webhook deliveries and closed-browser reconciliation cleanly.
 */
export async function processPaymentWebhookService(args: {
  db: SandboxDatabase;
  rawBody: string;
  signature: string | null;
}): Promise<{ duplicate: boolean; status: string; paymentId?: string; bookingId?: string }> {
  const { db, rawBody, signature } = args;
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

  // Idempotency guard: duplicate delivery returns 200 without double-processing
  const existingEvent = db.paymentEvents.find(
    (e) => e.gateway === payload.gateway && e.webhookEventId === payload.eventId
  );
  if (existingEvent) {
    return {
      duplicate: true,
      status: "already_processed",
      paymentId: existingEvent.paymentId,
      bookingId: payload.bookingId,
    };
  }

  const payment = db.payments.find((p) => p.gatewayOrderId === payload.gatewayOrderId);
  if (!payment) {
    throw new DomainError("PAYMENT_NOT_FOUND", "Payment order not found.", 404);
  }

  const booking = db.bookings.find((b) => b.id === payment.bookingId);
  if (!booking) {
    throw new DomainError("BOOKING_NOT_FOUND", "Linked booking not found.", 404);
  }

  if (payload.bookingId !== booking.id) {
    throw new DomainError("PAYMENT_BOOKING_MISMATCH", "Payment is not associated with this booking.", 409);
  }
  if (payload.amountPaise !== payment.amountPaise) {
    throw new DomainError("PAYMENT_AMOUNT_MISMATCH", "Webhook amount does not match the payment snapshot.", 409);
  }

  const nowIso = new Date().toISOString();

  if (payload.eventType === "payment.captured") {
    payment.status = "captured";
    payment.gatewayPaymentId = payload.gatewayPaymentId;
    payment.updatedAt = nowIso;

    if (booking.status === "pending_payment" || booking.status === "failed") {
      const from = booking.status;
      booking.status = "confirmed";
      booking.updatedAt = nowIso;

      db.bookingEvents.push({
        id: makeId("bev"),
        bookingId: booking.id,
        fromStatus: from,
        toStatus: "confirmed",
        note: `Sandbox payment captured (${payload.gatewayPaymentId}); booking confirmed.`,
        createdAt: nowIso,
      });

      // Append-only ledger entries (pending until session completes)
      db.ledgerEntries.unshift(
        {
          id: makeId("ldg"),
          providerId: booking.providerId,
          bookingId: booking.id,
          paymentId: payment.id,
          entryType: "booking_credit",
          amountPaise: booking.pricing.baseAmountPaise,
          description: `Gross booking fare for ${booking.referenceCode}`,
          status: "pending",
          createdAt: nowIso,
        },
        {
          id: makeId("ldg"),
          providerId: booking.providerId,
          bookingId: booking.id,
          paymentId: payment.id,
          entryType: "platform_fee_debit",
          amountPaise: -booking.pricing.platformFeePaise,
          description: `URJA platform fee (8%) for ${booking.referenceCode}`,
          status: "pending",
          createdAt: nowIso,
        }
      );

      const provider = db.providers.find((p) => p.id === booking.providerId);
      appendNotification(db, {
        userId: booking.customerId,
        type: "payment_successful",
        title: "Booking confirmed",
        body: `Sandbox payment succeeded for ${booking.referenceCode}.`,
        href: `/app/bookings/${booking.id}`,
        channel: "in_app",
        deliveryStatus: "delivered",
      });
      if (provider) {
        appendNotification(db, {
          userId: provider.ownerUserId,
          type: "booking_confirmed",
          title: "Confirmed booking received",
          body: `${booking.referenceCode} is confirmed and scheduled.`,
          href: `/provider/bookings/${booking.id}`,
          channel: "in_app",
          deliveryStatus: "delivered",
        });
      }
    }
  } else if (payload.eventType === "payment.failed") {
    payment.status = "failed";
    payment.failureReason = payload.failureReason || "Sandbox payment failed.";
    payment.updatedAt = nowIso;

    if (booking.status === "pending_payment") {
      booking.status = "failed";
      booking.updatedAt = nowIso;
      db.bookingEvents.push({
        id: makeId("bev"),
        bookingId: booking.id,
        fromStatus: "pending_payment",
        toStatus: "failed",
        note: payment.failureReason,
        createdAt: nowIso,
      });
      appendNotification(db, {
        userId: booking.customerId,
        type: "payment_failed",
        title: "Payment failed",
        body: `Sandbox payment failed for ${booking.referenceCode}.`,
        href: `/app/bookings/${booking.id}`,
        channel: "in_app",
        deliveryStatus: "delivered",
      });
    }
  }

  db.paymentEvents.unshift({
    id: makeId("pev"),
    paymentId: payment.id,
    gateway: payload.gateway,
    webhookEventId: payload.eventId,
    eventType: payload.eventType,
    signatureVerified: true,
    payloadSummary: `${payload.eventType} for ${payload.gatewayOrderId}`,
    processedAt: nowIso,
  });

  appendAuditLog(db, {
    action: `webhook.${payload.eventType}`,
    entityType: "payment",
    entityId: payment.id,
    metadata: { webhookEventId: payload.eventId, bookingId: booking.id, mode: payment.mode },
  });

  persistSandboxDb();
  return {
    duplicate: false,
    status: payment.status,
    paymentId: payment.id,
    bookingId: booking.id,
  };
}
