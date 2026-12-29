import { describe, it, expect, beforeEach } from "vitest";
import {
  createBookingService,
  createSandboxCheckoutService,
  performBookingActionService,
  processPaymentWebhookService,
} from "@/features/bookings/service";
import { createReviewService } from "@/features/reviews/service";
import { evaluateCompatibility } from "@/features/vehicles/compatibility";
import { runUrjaAssist } from "@/features/assistant/service";
import { getPaymentGateway, type GatewayWebhookPayload } from "@/lib/payments/adapter";
import {
  canAccessAdmin,
  canApproveVerification,
  canManageProvider,
  canPublishProviderInfrastructure,
  canViewExactLocation,
} from "@/lib/permissions";
import {
  deriveProviderBalance,
  resetSandboxDbForTests,
  sweepExpiredBookings,
} from "@/lib/store/sandbox-store";
import type { SandboxDatabase } from "@/lib/store/seed-data";
import { makeId } from "@/lib/utils";

const SLOT_START = "2027-01-15T05:30:00.000Z"; // 11:00 IST
const SLOT_END = "2027-01-15T06:30:00.000Z"; // 12:00 IST

describe("URJA Marketplace Core Scenarios", () => {
  let db: SandboxDatabase;

  beforeEach(() => {
    db = resetSandboxDbForTests(true);
    // Add a second customer + vehicle for concurrency & authorization tests
    const now = new Date().toISOString();
    db.profiles.push({
      id: "usr_customer_2",
      email: "second@sandbox.urja.local",
      fullName: "Second Driver",
      capabilities: ["customer"],
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    db.vehicles.push({
      id: "veh_customer_2",
      userId: "usr_customer_2",
      make: "MG",
      model: "ZS EV",
      year: 2025,
      category: "4w_suv",
      connectors: ["type_2", "ccs2"],
      maxAcKw: 7.4,
      maxDcKw: 76,
      batteryKwh: 50.3,
      isPrimary: true,
      createdAt: now,
      updatedAt: now,
    });
  });

  const getCustomer1 = () => db.profiles.find((p) => p.id === "usr_demo_customer")!;
  const getCustomer2 = () => db.profiles.find((p) => p.id === "usr_customer_2")!;
  const getPrivateHost = () => db.profiles.find((p) => p.id === "usr_demo_private")!;
  const getCommercialOp = () => db.profiles.find((p) => p.id === "usr_demo_commercial")!;

  it("1. prevents overlapping double-bookings when two customers race for the same slot", async () => {
    const [r1, r2] = await Promise.allSettled([
      createBookingService({
        db,
        customer: getCustomer1(),
        chargerId: "chg_demo_ccs_01",
        vehicleId: "veh_demo_nexon",
        startTime: SLOT_START,
        endTime: SLOT_END,
      }),
      createBookingService({
        db,
        customer: getCustomer2(),
        chargerId: "chg_demo_ccs_01",
        vehicleId: "veh_customer_2",
        startTime: SLOT_START,
        endTime: SLOT_END,
      }),
    ]);

    const fulfilled = [r1, r2].filter((r) => r.status === "fulfilled");
    const rejected = [r1, r2].filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason.code).toBe("SLOT_CONFLICT");
  });

  it("2. allows a provider to decline a manual booking request", async () => {
    const { booking } = await createBookingService({
      db,
      customer: getCustomer1(),
      chargerId: "chg_demo_priv_t2_04",
      vehicleId: "veh_demo_nexon",
      startTime: SLOT_START,
      endTime: SLOT_END,
    });
    expect(booking.status).toBe("pending_provider");

    const declined = await performBookingActionService({
      db,
      actor: getPrivateHost(),
      bookingId: booking.id,
      action: "decline",
      reason: "Driveway unavailable",
    });
    expect(declined.booking.status).toBe("rejected");
  });

  it("3. expires abandoned instant checkout holds and frees the slot", async () => {
    const { booking } = await createBookingService({
      db,
      customer: getCustomer1(),
      chargerId: "chg_demo_ccs_01",
      vehicleId: "veh_demo_nexon",
      startTime: SLOT_START,
      endTime: SLOT_END,
    });
    expect(booking.status).toBe("pending_payment");

    // Simulate hold expiry in the past
    booking.holdExpiresAt = new Date(Date.now() - 60_000).toISOString();
    booking.paymentDeadlineAt = booking.holdExpiresAt;
    const expired = sweepExpiredBookings(db);
    expect(expired).toBe(1);
    expect(booking.status).toBe("expired");

    // Second customer can now book that exact slot cleanly
    const { booking: b2 } = await createBookingService({
      db,
      customer: getCustomer2(),
      chargerId: "chg_demo_ccs_01",
      vehicleId: "veh_customer_2",
      startTime: SLOT_START,
      endTime: SLOT_END,
    });
    expect(b2.status).toBe("pending_payment");
  });

  it("4. confirms booking via signed webhook even if browser closes before confirmation", async () => {
    const { booking } = await createBookingService({
      db,
      customer: getCustomer1(),
      chargerId: "chg_demo_ccs_01",
      vehicleId: "veh_demo_nexon",
      startTime: SLOT_START,
      endTime: SLOT_END,
    });
    const { payment } = await createSandboxCheckoutService({
      db,
      customer: getCustomer1(),
      bookingId: booking.id,
    });

    const gateway = getPaymentGateway();
    const payload: GatewayWebhookPayload = {
      eventId: makeId("evt"),
      eventType: "payment.captured",
      gateway: "sandbox",
      gatewayOrderId: payment.gatewayOrderId,
      gatewayPaymentId: makeId("pay"),
      amountPaise: payment.amountPaise,
      bookingId: booking.id,
      occurredAt: new Date().toISOString(),
    };
    const raw = JSON.stringify(payload);
    const sig = gateway.signWebhookPayload(raw);

    const res = await processPaymentWebhookService({ db, rawBody: raw, signature: sig });
    expect(res.duplicate).toBe(false);
    expect(booking.status).toBe("confirmed");
    expect(payment.status).toBe("captured");

    // Reject forged webhook signature
    await expect(
      processPaymentWebhookService({ db, rawBody: raw, signature: "bad_signature" })
    ).rejects.toThrow();
  });

  it("5. processes duplicate webhook deliveries idempotently without double ledger credits", async () => {
    const { booking } = await createBookingService({
      db,
      customer: getCustomer1(),
      chargerId: "chg_demo_ccs_01",
      vehicleId: "veh_demo_nexon",
      startTime: SLOT_START,
      endTime: SLOT_END,
    });
    const { payment } = await createSandboxCheckoutService({
      db,
      customer: getCustomer1(),
      bookingId: booking.id,
    });

    const gateway = getPaymentGateway();
    const raw = JSON.stringify({
      eventId: "evt_duplicate_test_001",
      eventType: "payment.captured",
      gateway: "sandbox",
      gatewayOrderId: payment.gatewayOrderId,
      gatewayPaymentId: "sbx_pay_dup_001",
      amountPaise: payment.amountPaise,
      bookingId: booking.id,
      occurredAt: new Date().toISOString(),
    } satisfies GatewayWebhookPayload);
    const sig = gateway.signWebhookPayload(raw);

    const first = await processPaymentWebhookService({ db, rawBody: raw, signature: sig });
    const second = await processPaymentWebhookService({ db, rawBody: raw, signature: sig });

    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(db.ledgerEntries.filter((l) => l.bookingId === booking.id)).toHaveLength(2);
  });

  it("6. blocks new bookings and acceptance for a suspended provider", async () => {
    const provider = db.providers.find((p) => p.id === "prv_demo_priv_blr")!;
    const { booking } = await createBookingService({
      db,
      customer: getCustomer1(),
      chargerId: "chg_demo_priv_t2_04",
      vehicleId: "veh_demo_nexon",
      startTime: SLOT_START,
      endTime: SLOT_END,
    });

    provider.verificationStatus = "suspended";

    await expect(
      performBookingActionService({
        db,
        actor: getPrivateHost(),
        bookingId: booking.id,
        action: "accept",
      })
    ).rejects.toMatchObject({ code: "PROVIDER_SUSPENDED" });

    await expect(
      createBookingService({
        db,
        customer: getCustomer2(),
        chargerId: "chg_demo_priv_t2_04",
        vehicleId: "veh_customer_2",
        startTime: "2027-01-16T05:30:00.000Z",
        endTime: "2027-01-16T06:30:00.000Z",
      })
    ).rejects.toMatchObject({ code: "PROVIDER_SUSPENDED" });
  });

  it("7. creates refund and ledger reversal when customer cancels a confirmed booking", async () => {
    const { booking } = await createBookingService({
      db,
      customer: getCustomer1(),
      chargerId: "chg_demo_ccs_01",
      vehicleId: "veh_demo_nexon",
      startTime: SLOT_START,
      endTime: SLOT_END,
    });
    const { payment } = await createSandboxCheckoutService({
      db,
      customer: getCustomer1(),
      bookingId: booking.id,
    });
    const gateway = getPaymentGateway();
    const raw = JSON.stringify({
      eventId: makeId("evt"),
      eventType: "payment.captured",
      gateway: "sandbox",
      gatewayOrderId: payment.gatewayOrderId,
      gatewayPaymentId: makeId("pay"),
      amountPaise: payment.amountPaise,
      bookingId: booking.id,
      occurredAt: new Date().toISOString(),
    } satisfies GatewayWebhookPayload);
    await processPaymentWebhookService({ db, rawBody: raw, signature: gateway.signWebhookPayload(raw) });

    await performBookingActionService({
      db,
      actor: getCustomer1(),
      bookingId: booking.id,
      action: "cancel",
      reason: "Plans changed",
    });

    expect(booking.status).toBe("cancelled");
    expect(payment.status).toBe("refunded");
    expect(db.refunds).toHaveLength(1);
    expect(db.ledgerEntries.some((l) => l.entryType === "refund_debit")).toBe(true);
  });

  it("8. prevents accepting a manual request if charger becomes unavailable", async () => {
    const { booking } = await createBookingService({
      db,
      customer: getCustomer1(),
      chargerId: "chg_demo_priv_t2_04",
      vehicleId: "veh_demo_nexon",
      startTime: SLOT_START,
      endTime: SLOT_END,
    });
    const charger = db.chargers.find((c) => c.id === "chg_demo_priv_t2_04")!;
    charger.status = "paused";

    await expect(
      performBookingActionService({
        db,
        actor: getPrivateHost(),
        bookingId: booking.id,
        action: "accept",
      })
    ).rejects.toMatchObject({ code: "CHARGER_UNAVAILABLE" });
  });

  it("9. prevents a customer from modifying another customer's booking", async () => {
    const { booking } = await createBookingService({
      db,
      customer: getCustomer1(),
      chargerId: "chg_demo_ccs_01",
      vehicleId: "veh_demo_nexon",
      startTime: SLOT_START,
      endTime: SLOT_END,
    });

    await expect(
      performBookingActionService({
        db,
        actor: getCustomer2(),
        bookingId: booking.id,
        action: "cancel",
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("10. prevents a provider from modifying another provider's listing", () => {
    const commProvider = db.providers.find((p) => p.id === "prv_demo_comm_blr")!;
    expect(canManageProvider(getPrivateHost(), commProvider)).toBe(false);
    expect(canManageProvider(getCommercialOp(), commProvider)).toBe(true);
  });

  it("prevents unverified providers from publishing charging infrastructure", () => {
    const provider = db.providers.find((p) => p.ownerUserId === getPrivateHost().id)!;
    provider.verificationStatus = "pending";
    expect(canPublishProviderInfrastructure(provider)).toBe(false);

    provider.verificationStatus = "verified";
    expect(canPublishProviderInfrastructure(provider)).toBe(true);
  });

  it("11. rejects reviews for bookings that are not completed and allows them once completed", async () => {
    const { booking } = await createBookingService({
      db,
      customer: getCustomer1(),
      chargerId: "chg_demo_ccs_01",
      vehicleId: "veh_demo_nexon",
      startTime: SLOT_START,
      endTime: SLOT_END,
    });

    expect(() =>
      createReviewService({
        db,
        customer: getCustomer1(),
        bookingId: booking.id,
        rating: 5,
        comment: "Trying to review before charging finishes.",
      })
    ).toThrow(/completed/i);

    const { payment } = await createSandboxCheckoutService({
      db,
      customer: getCustomer1(),
      bookingId: booking.id,
    });
    const gateway = getPaymentGateway();
    const raw = JSON.stringify({
      eventId: makeId("evt"),
      eventType: "payment.captured",
      gateway: "sandbox",
      gatewayOrderId: payment.gatewayOrderId,
      gatewayPaymentId: makeId("pay"),
      amountPaise: payment.amountPaise,
      bookingId: booking.id,
      occurredAt: new Date().toISOString(),
    } satisfies GatewayWebhookPayload);
    await processPaymentWebhookService({ db, rawBody: raw, signature: gateway.signWebhookPayload(raw) });

    await performBookingActionService({
      db,
      actor: getCommercialOp(),
      bookingId: booking.id,
      action: "complete_session",
      energyDeliveredKwh: 18.4,
    });

    const bal = deriveProviderBalance(db, "prv_demo_comm_blr");
    expect(bal.availablePaise).toBeGreaterThan(0);

    const review = createReviewService({
      db,
      customer: getCustomer1(),
      bookingId: booking.id,
      rating: 5,
      comment: "Clean bay and smooth CCS2 charging session.",
    });
    expect(review.rating).toBe(5);
  });

  it("12. enforces admin-only access controls strictly on server capabilities", () => {
    const admin = db.profiles.find((p) => p.id === "usr_demo_admin")!;
    expect(canAccessAdmin(getCustomer1())).toBe(false);
    expect(canAccessAdmin(getPrivateHost())).toBe(false);
    expect(canApproveVerification(getCommercialOp())).toBe(false);
    expect(canAccessAdmin(admin)).toBe(true);
    expect(canApproveVerification(admin)).toBe(true);
  });

  it("evaluates real EV-to-charger compatibility and power caps accurately", () => {
    const nexon = db.vehicles.find((v) => v.id === "veh_demo_nexon")!;
    const ccs60 = db.chargers.find((c) => c.id === "chg_demo_ccs_01")!;
    const socket15a = db.chargers.find((c) => c.id === "chg_demo_priv_15a_05")!;

    const c1 = evaluateCompatibility(nexon, ccs60);
    expect(c1.compatible).toBe(true);
    expect(c1.status).toBe("compatible_limited");
    expect(c1.effectivePowerKw).toBe(50);

    const c2 = evaluateCompatibility(nexon, socket15a);
    expect(c2.compatible).toBe(false);
  });

  it("masks residential addresses publicly and unlocks them after confirmed booking", () => {
    const privLoc = db.locations.find((l) => l.id === "loc_demo_indiranagar")!;
    expect(
      canViewExactLocation({
        viewer: getCustomer1(),
        providerOwnerUserId: "usr_demo_private",
        isResidential: true,
        locationId: privLoc.id,
        viewerBookings: [],
      })
    ).toBe(false);

    expect(
      canViewExactLocation({
        viewer: getCustomer1(),
        providerOwnerUserId: "usr_demo_private",
        isResidential: true,
        locationId: privLoc.id,
        viewerBookings: [
          { locationId: privLoc.id, customerId: "usr_demo_customer", status: "confirmed" },
        ],
      })
    ).toBe(true);
  });

  it("runs URJA Assist cleanly in deterministic fallback mode without OpenAI key", async () => {
    const res = await runUrjaAssist({
      db,
      user: getCustomer1(),
      message: "Find compatible CCS2 chargers near me",
    });
    expect(res.toolCallsUsed).toContain("search_chargers");
    expect(res.reply).toContain("Nexon EV");
  });
});
