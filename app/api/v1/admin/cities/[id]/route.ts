import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { canAccessAdmin } from "@/lib/permissions";
import { appendAuditLog, getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { z } from "zod";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  if (!canAccessAdmin(user)) return errJson("FORBIDDEN", "Admin role required.", 403);

  const { id } = await context.params;
  const parsed = z
    .object({ isActive: z.boolean() })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errJson("VALIDATION_ERROR", "isActive boolean required.", 400);

  const db = getSandboxDb();
  const city = db.cities.find((c) => c.id === id);
  if (!city) return errJson("NOT_FOUND", "City not found.", 404);

  city.isActive = parsed.data.isActive;
  appendAuditLog(db, {
    actorUserId: user.id,
    action: city.isActive ? "city.activated" : "city.deactivated",
    entityType: "city",
    entityId: city.id,
    metadata: { name: city.name },
  });
  persistSandboxDb();
  return okJson({ city });
}
