import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { canManageProvider } from "@/lib/permissions";
import { appendAuditLog, getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { makeId } from "@/lib/utils";
import { availabilityUpdateSchema, chargerCreateSchema } from "@/lib/validation/schemas";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  const { id } = await context.params;
  if (!isSupabaseConfigured()) return errJson("NOT_AVAILABLE", "Sandbox charger deletion is not implemented.", 400);
  const supabase = await createSupabaseServerClient();
  const { data: charger } = await supabase.from("chargers").select("provider_id,status").eq("id", id).maybeSingle();
  if (!charger) return errJson("NOT_FOUND", "Charger not found.", 404);
  const { data: provider } = await supabase.from("providers").select("owner_user_id").eq("id", charger.provider_id).maybeSingle();
  if (!provider || provider.owner_user_id !== user.id) return errJson("FORBIDDEN", "You cannot archive another provider's listing.", 403);
  const { error } = await supabase
    .from("chargers")
    .update({ status: "suspended", updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return errJson("CHARGER_ARCHIVE_FAILED", "Unable to archive charger.", 500);
  return okJson({ archived: true });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  const { id } = await context.params;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const parsed = chargerCreateSchema.partial().safeParse(await request.json().catch(() => null));
    if (!parsed.success) return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid update.", 400);
    const { data: charger } = await supabase.from("chargers").select("provider_id").eq("id", id).maybeSingle();
    if (!charger) return errJson("NOT_FOUND", "Charger not found.", 404);
    const { data: provider } = await supabase.from("providers").select("owner_user_id").eq("id", charger.provider_id).maybeSingle();
    if (!provider || provider.owner_user_id !== user.id) {
      return errJson("FORBIDDEN", "You cannot modify another provider's listing.", 403);
    }
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (parsed.data.locationId !== undefined) updates.location_id = parsed.data.locationId;
    if (parsed.data.name !== undefined) updates.name = parsed.data.name;
    if (parsed.data.description !== undefined) updates.description = parsed.data.description;
    if (parsed.data.chargerType !== undefined) updates.charger_type = parsed.data.chargerType;
    if (parsed.data.connectorStandard !== undefined) updates.connector_standard = parsed.data.connectorStandard;
    if (parsed.data.currentType !== undefined) updates.current_type = parsed.data.currentType;
    if (parsed.data.maxPowerKw !== undefined) updates.max_power_kw = parsed.data.maxPowerKw;
    if (parsed.data.voltageV !== undefined) updates.voltage_v = parsed.data.voltageV;
    if (parsed.data.phases !== undefined) updates.phases = parsed.data.phases;
    if (parsed.data.supportedCategories !== undefined) updates.supported_categories = parsed.data.supportedCategories;
    if (parsed.data.pricingModel !== undefined) updates.pricing_model = parsed.data.pricingModel;
    if (parsed.data.pricePerKwhPaise !== undefined) updates.price_per_kwh_paise = parsed.data.pricePerKwhPaise;
    if (parsed.data.pricePerHourPaise !== undefined) updates.price_per_hour_paise = parsed.data.pricePerHourPaise;
    if (parsed.data.bookingMode !== undefined) updates.booking_mode = parsed.data.bookingMode;
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;
    if (parsed.data.minSlotMinutes !== undefined) updates.min_slot_minutes = parsed.data.minSlotMinutes;
    if (parsed.data.maxSlotMinutes !== undefined) updates.max_slot_minutes = parsed.data.maxSlotMinutes;
    if (parsed.data.cableProvided !== undefined) updates.cable_provided = parsed.data.cableProvided;
    if (parsed.data.weatherProtected !== undefined) updates.weather_protected = parsed.data.weatherProtected;
    if (parsed.data.safetyEquipmentNote !== undefined) updates.safety_equipment_note = parsed.data.safetyEquipmentNote;
    const { data, error } = await supabase.from("chargers").update(updates).eq("id", id).select("*").single();
    if (error) return errJson("CHARGER_UPDATE_FAILED", "Unable to update charger.", 500);
    return okJson({ charger: data });
  }

  const db = getSandboxDb();
  const charger = db.chargers.find((c) => c.id === id);
  if (!charger) return errJson("NOT_FOUND", "Charger not found.", 404);

  const provider = db.providers.find((p) => p.id === charger.providerId);
  if (!canManageProvider(user, provider)) {
    return errJson("FORBIDDEN", "You cannot modify another provider's listing.", 403);
  }

  const parsed = chargerCreateSchema.partial().safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid update.", 400);
  }

  Object.assign(charger, parsed.data, { updatedAt: new Date().toISOString() });
  appendAuditLog(db, {
    actorUserId: user.id,
    action: "charger.updated",
    entityType: "charger",
    entityId: charger.id,
    metadata: parsed.data as Record<string, unknown>,
  });
  persistSandboxDb();
  return okJson({ charger });
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  const { id } = await context.params;

  const db = getSandboxDb();
  const charger = db.chargers.find((c) => c.id === id);
  if (!charger) return errJson("NOT_FOUND", "Charger not found.", 404);

  const provider = db.providers.find((p) => p.id === charger.providerId);
  if (!canManageProvider(user, provider)) {
    return errJson("FORBIDDEN", "You cannot modify another provider's availability.", 403);
  }

  const parsed = availabilityUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid rules.", 400);
  }

  db.availabilityRules = db.availabilityRules.filter((r) => r.chargerId !== charger.id);
  for (const r of parsed.data.rules) {
    db.availabilityRules.push({ id: makeId("ar"), chargerId: charger.id, ...r });
  }

  if (parsed.data.exceptions) {
    db.availabilityExceptions = db.availabilityExceptions.filter((e) => e.chargerId !== charger.id);
    for (const ex of parsed.data.exceptions) {
      db.availabilityExceptions.push({ id: makeId("aex"), chargerId: charger.id, ...ex });
    }
  }

  persistSandboxDb();
  return okJson({ ok: true });
}
