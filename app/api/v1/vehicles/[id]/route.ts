import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { vehicleCreateSchema } from "@/lib/validation/schemas";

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

  const db = getSandboxDb();
  const idx = db.vehicles.findIndex((v) => v.id === id && v.userId === user.id);
  if (idx === -1) return errJson("NOT_FOUND", "Vehicle not found.", 404);

  db.vehicles.splice(idx, 1);
  persistSandboxDb();
  return okJson({ deleted: true });
}
