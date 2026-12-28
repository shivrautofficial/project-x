import { getCurrentUser } from "@/lib/auth/session";
import { createBookingService, DomainError } from "@/features/bookings/service";
import { errJson, okJson } from "@/lib/http/response";
import { canAccessAdmin } from "@/lib/permissions";
import { getSandboxDb, sweepExpiredBookings } from "@/lib/store/sandbox-store";
import { bookingCreateSchema } from "@/lib/validation/schemas";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") || "customer";
  const db = getSandboxDb();
  sweepExpiredBookings(db);

  let bookings = db.bookings;
  if (scope === "all") {
    if (!canAccessAdmin(user)) {
      return errJson("FORBIDDEN", "Admin permission required.", 403);
    }
  } else if (scope === "provider") {
    const ownedProviderIds = new Set(
      db.providers.filter((p) => p.ownerUserId === user.id).map((p) => p.id)
    );
    bookings = bookings.filter((b) => ownedProviderIds.has(b.providerId));
  } else {
    bookings = bookings.filter((b) => b.customerId === user.id);
  }

  const enriched = bookings.map((b) => {
    const charger = db.chargers.find((c) => c.id === b.chargerId);
    const location = db.locations.find((l) => l.id === b.locationId);
    const provider = db.providers.find((p) => p.id === b.providerId);
    const vehicle = db.vehicles.find((v) => v.id === b.vehicleId);
    const payment = db.payments.find((p) => p.bookingId === b.id);
    const hasReview = db.reviews.some((r) => r.bookingId === b.id);
    return {
      ...b,
      chargerName: charger?.name || "Charging point",
      connectorStandard: charger?.connectorStandard,
      areaLabel: location?.areaLabel || "",
      providerName: provider?.displayName || "",
      vehicleLabel: vehicle ? `${vehicle.make} ${vehicle.model}` : "",
      paymentStatus: payment?.status,
      hasReview,
    };
  });

  return okJson({ bookings: enriched });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Please sign in to book a charger.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errJson("INVALID_JSON", "Invalid JSON payload.", 400);
  }

  const parsed = bookingCreateSchema.safeParse(body);
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid booking fields.", 400);
  }

  try {
    const db = getSandboxDb();
    const { booking, chargerName } = await createBookingService({
      db,
      customer: user,
      chargerId: parsed.data.chargerId,
      vehicleId: parsed.data.vehicleId,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      notes: parsed.data.notes,
    });
    return okJson({ booking, chargerName }, 201);
  } catch (err) {
    if (err instanceof DomainError) {
      return errJson(err.code, err.message, err.status);
    }
    return errJson("INTERNAL_ERROR", "Unable to create booking.", 500);
  }
}
