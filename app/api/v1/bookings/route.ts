import { getCurrentUser } from "@/lib/auth/session";
import { createBookingService, DomainError } from "@/features/bookings/service";
import { errJson, okJson } from "@/lib/http/response";
import { canAccessAdmin } from "@/lib/permissions";
import { getSandboxDb, sweepExpiredBookings } from "@/lib/store/sandbox-store";
import { bookingCreateSchema } from "@/lib/validation/schemas";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { evaluateCompatibility } from "@/features/vehicles/compatibility";
import { calculateBookingPricing } from "@/features/bookings/pricing";
import { makeReferenceCode } from "@/lib/utils";
import { insertNotificationOnce } from "@/lib/notifications";
import { logEvent, reportException } from "@/lib/observability/logger";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") || "customer";
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("bookings")
      .select("*, chargers(name), locations(area_label), providers(display_name), vehicles(make,model), payments(status)");
    if (scope === "all") {
      if (!canAccessAdmin(user)) return errJson("FORBIDDEN", "Admin permission required.", 403);
    } else if (scope === "provider") {
      const { data: memberships } = await supabase
        .from("provider_members")
        .select("provider_id")
        .eq("user_id", user.id)
        .eq("status", "active");
      const ids = (memberships || []).map((item) => item.provider_id);
      if (ids.length === 0) {
        const { data: owned } = await supabase
          .from("providers")
          .select("id")
          .eq("owner_user_id", user.id);
        ids.push(...(owned || []).map((item) => item.id));
      }
      query = query.in("provider_id", ids);
    } else {
      query = query.eq("customer_id", user.id);
    }
    const { data, error } = await query.order("created_at", { ascending: false });
    if (error) return errJson("BOOKINGS_LOAD_FAILED", "Unable to load bookings.", 500);
    return okJson({
      bookings: (data || []).map((booking) => ({
        id: booking.id,
        referenceCode: booking.reference_code,
        status: booking.status,
        startTime: booking.start_time,
        endTime: booking.end_time,
        chargerName: booking.chargers?.name || "Charging point",
        areaLabel: booking.locations?.area_label || "",
        providerName: booking.providers?.display_name || "",
        vehicleLabel: booking.vehicles
          ? `${booking.vehicles.make} ${booking.vehicles.model}`
          : "",
        pricing: { totalAmountPaise: booking.total_amount_paise },
      })),
    });
  }

  const db = getSandboxDb();
  sweepExpiredBookings(db);

  let bookings = db.bookings;
  if (scope === "all") {
    if (!canAccessAdmin(user)) {
      return errJson("FORBIDDEN", "Admin permission required.", 403);
    }
  } else if (scope === "provider") {
    const ownedProviderIds = new Set(
      db.providers.filter((p) => p.ownerUserId === user.id).map((p) => p.id)
    );
    bookings = bookings.filter((b) => ownedProviderIds.has(b.providerId));
  } else {
    bookings = bookings.filter((b) => b.customerId === user.id);
  }

  const enriched = bookings.map((b) => {
    const charger = db.chargers.find((c) => c.id === b.chargerId);
    const location = db.locations.find((l) => l.id === b.locationId);
    const provider = db.providers.find((p) => p.id === b.providerId);
    const vehicle = db.vehicles.find((v) => v.id === b.vehicleId);
    const payment = db.payments.find((p) => p.bookingId === b.id);
    const hasReview = db.reviews.some((r) => r.bookingId === b.id);
    return {
      ...b,
      chargerName: charger?.name || "Charging point",
      connectorStandard: charger?.connectorStandard,
      areaLabel: location?.areaLabel || "",
      providerName: provider?.displayName || "",
      vehicleLabel: vehicle ? `${vehicle.make} ${vehicle.model}` : "",
      paymentStatus: payment?.status,
      hasReview,
    };
  });

  return okJson({ bookings: enriched });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Please sign in to book a charger.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errJson("INVALID_JSON", "Invalid JSON payload.", 400);
  }

  const parsed = bookingCreateSchema.safeParse(body);
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid booking fields.", 400);
  }

  try {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const bookingWriter = createSupabaseAdminClient();
      const [{ data: charger, error: chargerError }, { data: vehicle, error: vehicleError }] =
        await Promise.all([
          bookingWriter
            .from("chargers")
            .select("*, providers(*), locations(*)")
            .eq("id", parsed.data.chargerId)
            .maybeSingle(),
          supabase
            .from("vehicles")
            .select("*")
            .eq("id", parsed.data.vehicleId)
            .eq("user_id", user.id)
            .maybeSingle(),
        ]);
      if (chargerError || !charger) throw new DomainError("CHARGER_NOT_FOUND", "Charger not found.", 404);
      if (charger.status !== "active") throw new DomainError("CHARGER_UNAVAILABLE", "This charger is unavailable.", 409);
      if (charger.providers?.verification_status !== "verified") {
        throw new DomainError("PROVIDER_NOT_VERIFIED", "This charging provider is not approved for bookings.", 409);
      }
      if (vehicleError || !vehicle) throw new DomainError("VEHICLE_NOT_FOUND", "Select one of your saved vehicles.", 404);

      const compatibility = evaluateCompatibility(
        {
          category: vehicle.category,
          connectors: vehicle.connectors,
          maxAcKw: Number(vehicle.max_ac_kw),
          maxDcKw: Number(vehicle.max_dc_kw),
          make: vehicle.make,
          model: vehicle.model,
        },
        {
          connectorStandard: charger.connector_standard,
          currentType: charger.current_type,
          maxPowerKw: Number(charger.max_power_kw),
          supportedCategories: charger.supported_categories,
          voltageV: charger.voltage_v,
        }
      );
      if (!compatibility.compatible) {
        throw new DomainError("INCOMPATIBLE_VEHICLE", compatibility.reasons.join(" "), 422);
      }

      const start = new Date(parsed.data.startTime);
      const end = new Date(parsed.data.endTime);
      const durationMinutes = Math.round((end.getTime() - start.getTime()) / 60_000);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
        throw new DomainError("INVALID_WINDOW", "End time must be after start time.", 400);
      }
      if (durationMinutes < charger.min_slot_minutes || durationMinutes > charger.max_slot_minutes) {
        throw new DomainError(
          "INVALID_DURATION",
          `Slot duration must be between ${charger.min_slot_minutes} and ${charger.max_slot_minutes} minutes.`,
          400
        );
      }

      const { data: conflicts } = await supabase
        .from("bookings")
        .select("id")
        .eq("charger_id", charger.id)
        .in("status", ["pending_payment", "confirmed", "in_progress"])
        .lt("start_time", parsed.data.endTime)
        .gt("end_time", parsed.data.startTime)
        .limit(1);
      if (conflicts && conflicts.length > 0) {
        throw new DomainError("SLOT_CONFLICT", "This charging slot overlaps with an existing reservation.", 409);
      }

      const pricing = calculateBookingPricing({
        charger: {
          pricingModel: charger.pricing_model,
          pricePerKwhPaise: charger.price_per_kwh_paise,
          pricePerHourPaise: charger.price_per_hour_paise,
          maxPowerKw: Number(charger.max_power_kw),
        },
        durationMinutes,
        effectivePowerKw: compatibility.effectivePowerKw,
      });
      const now = new Date();
      const instant = charger.booking_mode === "instant";
      const status = instant ? "pending_payment" : "pending_provider";
      const holdExpiry = instant ? new Date(now.getTime() + 10 * 60_000).toISOString() : null;
      const requestExpiry = instant ? null : new Date(now.getTime() + 24 * 60 * 60_000).toISOString();

      const { data: booking, error } = await bookingWriter
        .from("bookings")
        .insert({
          reference_code: makeReferenceCode("URJ"),
          customer_id: user.id,
          provider_id: charger.provider_id,
          charger_id: charger.id,
          location_id: charger.location_id,
          vehicle_id: vehicle.id,
          booking_mode: charger.booking_mode,
          status,
          start_time: parsed.data.startTime,
          end_time: parsed.data.endTime,
          pricing_model: pricing.pricingModel,
          duration_minutes: pricing.durationMinutes,
          estimated_kwh: pricing.estimatedKwh,
          unit_rate_paise: pricing.unitRatePaise,
          base_amount_paise: pricing.baseAmountPaise,
          platform_fee_paise: pricing.platformFeePaise,
          gst_paise: pricing.gstPaise,
          total_amount_paise: pricing.totalAmountPaise,
          provider_net_paise: pricing.providerNetPaise,
          hold_expires_at: holdExpiry,
          request_expires_at: requestExpiry,
          notes: parsed.data.notes || null,
          is_demo: false,
        })
        .select("*")
        .single();
      if (error) {
        if (error.code === "23P01") {
          throw new DomainError("SLOT_CONFLICT", "This charging slot was just reserved.", 409);
        }
        throw new DomainError("BOOKING_CREATE_FAILED", "Unable to create booking.", 500);
      }

      await insertNotificationOnce(supabase, {
        type: "booking_requested",
        entity_id: booking.id,
      });
      logEvent("info", "booking.created", request, {
        route: "/api/v1/bookings",
        operation: booking.status,
        status: 201,
      });
      return okJson({ booking, chargerName: charger.name }, 201);
    }

    const db = getSandboxDb();
    const { booking, chargerName } = await createBookingService({
      db,
      customer: user,
      chargerId: parsed.data.chargerId,
      vehicleId: parsed.data.vehicleId,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      notes: parsed.data.notes,
    });
    logEvent("info", "booking.created", request, {
      route: "/api/v1/bookings",
      operation: booking.status,
      status: 201,
    });
    return okJson({ booking, chargerName }, 201);
  } catch (err) {
    if (err instanceof DomainError) {
      logEvent("warn", "booking.create.rejected", request, {
        route: "/api/v1/bookings",
        code: err.code,
        status: err.status,
      });
      return errJson(err.code, err.message, err.status);
    }
    reportException(err, "booking.create.failed", request, {
      route: "/api/v1/bookings",
      code: "INTERNAL_ERROR",
      status: 500,
    });
    return errJson("INTERNAL_ERROR", "Unable to create booking.", 500);
  }
}
