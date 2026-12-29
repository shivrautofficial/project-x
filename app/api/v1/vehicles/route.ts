import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { makeId } from "@/lib/utils";
import { vehicleCreateSchema } from "@/lib/validation/schemas";
import type { Vehicle } from "@/types/domain";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("vehicles")
      .select("*")
      .eq("user_id", user.id)
      .order("is_primary", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) return errJson("VEHICLES_LOAD_FAILED", "Unable to load vehicles.", 500);
    return okJson({
      vehicles: (data || []).map((v) => ({
        id: v.id,
        userId: v.user_id,
        make: v.make,
        model: v.model,
        variant: v.variant || undefined,
        year: v.year,
        category: v.category,
        connectors: v.connectors,
        maxAcKw: Number(v.max_ac_kw),
        maxDcKw: Number(v.max_dc_kw),
        batteryKwh: Number(v.battery_kwh),
        registrationLabel: v.registration_label || undefined,
        isPrimary: v.is_primary,
        createdAt: v.created_at,
        updatedAt: v.updated_at,
      })),
    });
  }

  const db = getSandboxDb();
  const vehicles = db.vehicles.filter((v) => v.userId === user.id);
  return okJson({ vehicles });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errJson("INVALID_JSON", "Invalid request body.", 400);
  }

  const parsed = vehicleCreateSchema.safeParse(body);
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid vehicle specs.", 400);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (parsed.data.isPrimary) {
      await supabase.from("vehicles").update({ is_primary: false }).eq("user_id", user.id);
    }
    const { count } = await supabase
      .from("vehicles")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    const { data, error } = await supabase
      .from("vehicles")
      .insert({
        user_id: user.id,
        make: parsed.data.make,
        model: parsed.data.model,
        variant: parsed.data.variant || null,
        year: parsed.data.year,
        category: parsed.data.category,
        connectors: parsed.data.connectors,
        max_ac_kw: parsed.data.maxAcKw,
        max_dc_kw: parsed.data.maxDcKw,
        battery_kwh: parsed.data.batteryKwh,
        registration_label: parsed.data.registrationLabel || null,
        is_primary: parsed.data.isPrimary || !count,
      })
      .select("*")
      .single();
    if (error) return errJson("VEHICLE_CREATE_FAILED", "Unable to save vehicle.", 500);
    return okJson({ vehicle: data }, 201);
  }

  const db = getSandboxDb();
  const existingCount = db.vehicles.filter((v) => v.userId === user.id).length;
  const shouldBePrimary = Boolean(parsed.data.isPrimary) || existingCount === 0;

  if (shouldBePrimary) {
    for (const v of db.vehicles) {
      if (v.userId === user.id) v.isPrimary = false;
    }
  }

  const now = new Date().toISOString();
  const vehicle: Vehicle = {
    id: makeId("veh"),
    userId: user.id,
    make: parsed.data.make,
    model: parsed.data.model,
    variant: parsed.data.variant,
    year: parsed.data.year,
    category: parsed.data.category,
    connectors: parsed.data.connectors,
    maxAcKw: parsed.data.maxAcKw,
    maxDcKw: parsed.data.maxDcKw,
    batteryKwh: parsed.data.batteryKwh,
    registrationLabel: parsed.data.registrationLabel,
    isPrimary: shouldBePrimary,
    createdAt: now,
    updatedAt: now,
  };

  db.vehicles.unshift(vehicle);
  persistSandboxDb();
  return okJson({ vehicle }, 201);
}
