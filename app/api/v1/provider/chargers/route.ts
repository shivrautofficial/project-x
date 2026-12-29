import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import {
  canManageProvider,
  canPublishProviderInfrastructure,
  isProviderCapabilityUser,
} from "@/lib/permissions";
import { appendAuditLog, getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { makeId } from "@/lib/utils";
import { chargerCreateSchema } from "@/lib/validation/schemas";
import type { Charger } from "@/types/domain";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  if (!isProviderCapabilityUser(user)) {
    return errJson("FORBIDDEN", "Provider capability required.", 403);
  }

  const parsed = chargerCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid charger specs.", 400);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: location, error: locationError } = await supabase
      .from("locations")
      .select("id,provider_id")
      .eq("id", parsed.data.locationId)
      .maybeSingle();
    if (locationError || !location) return errJson("LOCATION_NOT_FOUND", "Select a valid location.", 404);
    const { data: provider } = await supabase
      .from("providers")
      .select("id,owner_user_id,verification_status")
      .eq("id", location.provider_id)
      .maybeSingle();
    if (!provider || provider.owner_user_id !== user.id) {
      return errJson("FORBIDDEN", "You cannot add chargers to another provider's location.", 403);
    }
    if (provider.verification_status !== "verified") {
      return errJson("VERIFICATION_REQUIRED", "Provider verification must be approved before publishing.", 403);
    }
    const { data, error } = await supabase
      .from("chargers")
      .insert({
        provider_id: location.provider_id,
        location_id: location.id,
        name: parsed.data.name,
        description: parsed.data.description,
        charger_type: parsed.data.chargerType,
        connector_standard: parsed.data.connectorStandard,
        current_type: parsed.data.currentType,
        max_power_kw: parsed.data.maxPowerKw,
        voltage_v: parsed.data.voltageV,
        phases: parsed.data.phases,
        supported_categories: parsed.data.supportedCategories,
        pricing_model: parsed.data.pricingModel,
        price_per_kwh_paise: parsed.data.pricePerKwhPaise,
        price_per_hour_paise: parsed.data.pricePerHourPaise,
        booking_mode: parsed.data.bookingMode,
        status: parsed.data.status || "draft",
        min_slot_minutes: parsed.data.minSlotMinutes,
        max_slot_minutes: parsed.data.maxSlotMinutes,
        cable_provided: parsed.data.cableProvided,
        weather_protected: parsed.data.weatherProtected,
        safety_equipment_note: parsed.data.safetyEquipmentNote || null,
        is_demo: false,
      })
      .select("*")
      .single();
    if (error) return errJson("CHARGER_CREATE_FAILED", "Unable to create charger.", 500);
    return okJson({ charger: data }, 201);
  }

  const db = getSandboxDb();
  const location = db.locations.find((l) => l.id === parsed.data.locationId);
  if (!location) return errJson("LOCATION_NOT_FOUND", "Select a valid charging location.", 404);

  const provider = db.providers.find((p) => p.id === location.providerId);
  if (!canManageProvider(user, provider)) {
    return errJson("FORBIDDEN", "You cannot add chargers to another provider's location.", 403);
  }
  if (!canPublishProviderInfrastructure(provider)) {
    return errJson("VERIFICATION_REQUIRED", "Provider verification must be approved before publishing.", 403);
  }

  const now = new Date().toISOString();
  const id = makeId("chg");
  const charger: Charger = {
    id,
    providerId: location.providerId,
    locationId: location.id,
    name: parsed.data.name,
    description: parsed.data.description,
    chargerType: parsed.data.chargerType,
    connectorStandard: parsed.data.connectorStandard,
    currentType: parsed.data.currentType,
    maxPowerKw: parsed.data.maxPowerKw,
    voltageV: parsed.data.voltageV,
    phases: parsed.data.phases,
    supportedCategories: parsed.data.supportedCategories,
    pricingModel: parsed.data.pricingModel,
    pricePerKwhPaise: parsed.data.pricePerKwhPaise,
    pricePerHourPaise: parsed.data.pricePerHourPaise,
    bookingMode: parsed.data.bookingMode,
    status: parsed.data.status || "draft",
    minSlotMinutes: parsed.data.minSlotMinutes,
    maxSlotMinutes: parsed.data.maxSlotMinutes,
    cableProvided: parsed.data.cableProvided,
    weatherProtected: parsed.data.weatherProtected,
    safetyEquipmentNote: parsed.data.safetyEquipmentNote,
    photos: [],
    metadata: {},
    createdAt: now,
    updatedAt: now,
  };

  db.chargers.unshift(charger);
  // Default availability: daily 07:00–22:00 IST so providers can adjust immediately
  for (let day = 0; day < 7; day++) {
    db.availabilityRules.push({
      id: makeId("ar"),
      chargerId: id,
      dayOfWeek: day,
      startMinute: 420,
      endMinute: 1320,
      isAvailable: true,
    });
  }

  appendAuditLog(db, {
    actorUserId: user.id,
    actorRole: user.capabilities.join(","),
    action: "charger.created",
    entityType: "charger",
    entityId: id,
    metadata: { connector: charger.connectorStandard, maxPowerKw: charger.maxPowerKw },
  });

  persistSandboxDb();
  return okJson({ charger }, 201);
}
