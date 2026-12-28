import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { buildPublicChargerView, getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { z } from "zod";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  const db = getSandboxDb();
  const primaryVehicle = db.vehicles.find((v) => v.userId === user.id && v.isPrimary);
  const items = db.savedChargers
    .filter((s) => s.userId === user.id)
    .map((s) => {
      const charger = db.chargers.find((c) => c.id === s.chargerId);
      if (!charger) return null;
      return buildPublicChargerView({ db, charger, viewer: user, vehicle: primaryVehicle });
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return okJson({ saved: items });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  const parsed = z.object({ chargerId: z.string().min(1) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errJson("VALIDATION_ERROR", "chargerId required.", 400);

  const db = getSandboxDb();
  const idx = db.savedChargers.findIndex(
    (s) => s.userId === user.id && s.chargerId === parsed.data.chargerId
  );

  if (idx >= 0) {
    db.savedChargers.splice(idx, 1);
    persistSandboxDb();
    return okJson({ saved: false });
  }

  db.savedChargers.unshift({
    userId: user.id,
    chargerId: parsed.data.chargerId,
    createdAt: new Date().toISOString(),
  });
  persistSandboxDb();
  return okJson({ saved: true });
}
