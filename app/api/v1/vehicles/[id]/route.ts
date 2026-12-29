import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { vehicleCreateSchema } from "@/lib/validation/schemas";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errJson("INVALID_JSON", "Invalid JSON.", 400);
  }

  const parsed = vehicleCreateSchema.partial().safeParse(body);
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid update.", 400);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (parsed.data.isPrimary) {
      await supabase.from("vehicles").update({ is_primary: false }).eq("user_id", user.id);
    }
    const { data, error } = await supabase
      .from("vehicles")
      .update({
        make: parsed.data.make,
        model: parsed.data.model,
        variant: parsed.data.variant,
        year: parsed.data.year,
        category: parsed.data.category,
        connectors: parsed.data.connectors,
        max_ac_kw: parsed.data.maxAcKw,
        max_dc_kw: parsed.data.maxDcKw,
        battery_kwh: parsed.data.batteryKwh,
        registration_label: parsed.data.registrationLabel,
        is_primary: parsed.data.isPrimary,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .maybeSingle();
    if (error) return errJson("VEHICLE_UPDATE_FAILED", "Unable to update vehicle.", 500);
    if (!data) return errJson("NOT_FOUND", "Vehicle not found.", 404);
    return okJson({ vehicle: data });
  }

  const db = getSandboxDb();
  const vehicle = db.vehicles.find((v) => v.id === id && v.userId === user.id);
  if (!vehicle) return errJson("NOT_FOUND", "Vehicle not found.", 404);

  if (parsed.data.isPrimary) {
    for (const v of db.vehicles) {
      if (v.userId === user.id) v.isPrimary = false;
    }
  }

  Object.assign(vehicle, parsed.data, { updatedAt: new Date().toISOString() });
  persistSandboxDb();
  return okJson({ vehicle });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  const { id } = await context.params;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("vehicles")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) return errJson("VEHICLE_DELETE_FAILED", "Unable to remove vehicle.", 500);
    return okJson({ deleted: true });
  }

  const db = getSandboxDb();
  const idx = db.vehicles.findIndex((v) => v.id === id && v.userId === user.id);
  if (idx === -1) return errJson("NOT_FOUND", "Vehicle not found.", 404);

  db.vehicles.splice(idx, 1);
  persistSandboxDb();
  return okJson({ deleted: true });
}
