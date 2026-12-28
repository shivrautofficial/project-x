import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { isProviderCapabilityUser } from "@/lib/permissions";
import { getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { makeId, maskResidentialCoords } from "@/lib/utils";
import { locationCreateSchema } from "@/lib/validation/schemas";
import type { LocationEntity } from "@/types/domain";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  if (!isProviderCapabilityUser(user)) {
    return errJson("FORBIDDEN", "Provider capability required.", 403);
  }

  const parsed = locationCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid location.", 400);
  }

  const db = getSandboxDb();
  const provider = db.providers.find((p) => p.ownerUserId === user.id);
  if (!provider) {
    return errJson("PROVIDER_NOT_FOUND", "Complete provider onboarding first.", 404);
  }

  const id = makeId("loc");
  const masked = parsed.data.isResidential
    ? maskResidentialCoords(parsed.data.lat, parsed.data.lng, id)
    : { publicLat: parsed.data.lat, publicLng: parsed.data.lng };

  const now = new Date().toISOString();
  const location: LocationEntity = {
    id,
    providerId: provider.id,
    cityId: parsed.data.cityId,
    name: parsed.data.name,
    areaLabel: parsed.data.areaLabel,
    isResidential: parsed.data.isResidential,
    publicLat: masked.publicLat,
    publicLng: masked.publicLng,
    exactLat: parsed.data.lat,
    exactLng: parsed.data.lng,
    addressLine1: parsed.data.addressLine1,
    addressLine2: parsed.data.addressLine2,
    postalCode: parsed.data.postalCode,
    accessInstructions: parsed.data.accessInstructions,
    parkingNotes: parsed.data.parkingNotes,
    amenities: parsed.data.amenities,
    createdAt: now,
    updatedAt: now,
  };

  db.locations.unshift(location);
  persistSandboxDb();
  return okJson({ location }, 201);
}
