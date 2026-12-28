import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import {
  buildPublicChargerView,
  getPublicReviewsForCharger,
  getSandboxDb,
  sweepExpiredBookings,
} from "@/lib/store/sandbox-store";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const vehicleId = searchParams.get("vehicleId") || undefined;

  const viewer = await getCurrentUser();
  const db = getSandboxDb();
  sweepExpiredBookings(db);

  const charger = db.chargers.find((c) => c.id === id);
  if (!charger) return errJson("NOT_FOUND", "Charger not found.", 404);

  const vehicle = vehicleId
    ? db.vehicles.find((v) => v.id === vehicleId && (!viewer || v.userId === viewer.id))
    : viewer
    ? db.vehicles.find((v) => v.userId === viewer.id && v.isPrimary)
    : undefined;

  const view = buildPublicChargerView({ db, charger, viewer, vehicle });
  if (!view) return errJson("NOT_FOUND", "Charger location unavailable.", 404);

  const rules = db.availabilityRules.filter((r) => r.chargerId === charger.id);
  const exceptions = db.availabilityExceptions.filter((e) => e.chargerId === charger.id);
  const reviews = getPublicReviewsForCharger(db, charger.id);

  // Return booked slot intervals without exposing customer identity
  const busySlots = db.bookings
    .filter(
      (b) =>
        b.chargerId === charger.id &&
        (b.status === "pending_payment" || b.status === "confirmed" || b.status === "in_progress")
    )
    .map((b) => ({ startTime: b.startTime, endTime: b.endTime, status: b.status }));

  return okJson({
    ...view,
    availabilityRules: rules,
    availabilityExceptions: exceptions,
    busySlots,
    reviews,
    isSaved: viewer
      ? db.savedChargers.some((s) => s.userId === viewer.id && s.chargerId === charger.id)
      : false,
  });
}
