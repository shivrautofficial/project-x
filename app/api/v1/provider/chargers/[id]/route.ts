import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { canManageProvider } from "@/lib/permissions";
import { appendAuditLog, getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { makeId } from "@/lib/utils";
import { availabilityUpdateSchema, chargerCreateSchema } from "@/lib/validation/schemas";

export async function PATCH(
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
