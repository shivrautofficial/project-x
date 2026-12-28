import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { makeId } from "@/lib/utils";
import { vehicleCreateSchema } from "@/lib/validation/schemas";
import type { Vehicle } from "@/types/domain";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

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
