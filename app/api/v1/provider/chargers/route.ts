import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { canManageProvider, isProviderCapabilityUser } from "@/lib/permissions";
import { appendAuditLog, getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { makeId } from "@/lib/utils";
import { chargerCreateSchema } from "@/lib/validation/schemas";
import type { Charger } from "@/types/domain";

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

  const db = getSandboxDb();
  const location = db.locations.find((l) => l.id === parsed.data.locationId);
  if (!location) return errJson("LOCATION_NOT_FOUND", "Select a valid charging location.", 404);

  const provider = db.providers.find((p) => p.id === location.providerId);
  if (!canManageProvider(user, provider)) {
    return errJson("FORBIDDEN", "You cannot add chargers to another provider's location.", 403);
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
    status: parsed.data.status || "active",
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
