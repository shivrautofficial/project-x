import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { isProviderCapabilityUser } from "@/lib/permissions";
import { getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { makeId, maskResidentialCoords } from "@/lib/utils";
import { locationCreateSchema } from "@/lib/validation/schemas";
import type { LocationEntity } from "@/types/domain";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: provider, error: providerError } = await supabase
      .from("providers")
      .select("id")
      .eq("owner_user_id", user.id)
      .limit(1)
      .maybeSingle();
    if (providerError || !provider) {
      return errJson("PROVIDER_NOT_FOUND", "Complete provider onboarding first.", 404);
    }
    const locationId = crypto.randomUUID();
    const publicCoordinates = parsed.data.isResidential
      ? maskResidentialCoords(parsed.data.lat, parsed.data.lng, locationId)
      : { publicLat: parsed.data.lat, publicLng: parsed.data.lng };
    const publicGeog = `POINT(${publicCoordinates.publicLng} ${publicCoordinates.publicLat})`;
    const exactGeog = `POINT(${parsed.data.lng} ${parsed.data.lat})`;
    const { data, error } = await supabase
      .from("locations")
      .insert({
        id: locationId,
        provider_id: provider.id,
        city_id: parsed.data.cityId,
        name: parsed.data.name,
        area_label: parsed.data.areaLabel,
        is_residential: parsed.data.isResidential,
        public_geog: publicGeog,
        exact_geog: exactGeog,
        address_line1: parsed.data.addressLine1,
        address_line2: parsed.data.addressLine2 || null,
        postal_code: parsed.data.postalCode,
        access_instructions: parsed.data.accessInstructions || null,
        parking_notes: parsed.data.parkingNotes || null,
        amenities: parsed.data.amenities,
      })
      .select("*")
      .single();
    if (error) return errJson("LOCATION_CREATE_FAILED", "Unable to create location.", 500);
    return okJson({ location: data }, 201);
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
