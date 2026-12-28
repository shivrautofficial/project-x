import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { canAccessAdmin, canManageProvider, canViewExactLocation } from "@/lib/permissions";
import { getSandboxDb, sweepExpiredBookings } from "@/lib/store/sandbox-store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  const { id } = await context.params;

  const db = getSandboxDb();
  sweepExpiredBookings(db);

  const booking = db.bookings.find((b) => b.id === id);
  if (!booking) return errJson("NOT_FOUND", "Booking not found.", 404);

  const provider = db.providers.find((p) => p.id === booking.providerId);
  const isCustomer = booking.customerId === user.id;
  const isProvider = canManageProvider(user, provider);
  const isAdmin = canAccessAdmin(user);

  if (!isCustomer && !isProvider && !isAdmin) {
    return errJson("FORBIDDEN", "You do not have access to this booking.", 403);
  }

  const charger = db.chargers.find((c) => c.id === booking.chargerId);
  const location = db.locations.find((l) => l.id === booking.locationId);
  const vehicle = db.vehicles.find((v) => v.id === booking.vehicleId);
  const payment = db.payments.find((p) => p.bookingId === booking.id);
  const session = db.chargingSessions.find((s) => s.bookingId === booking.id);
  const review = db.reviews.find((r) => r.bookingId === booking.id);
  const events = db.bookingEvents
    .filter((e) => e.bookingId === booking.id)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  const revealExact = location && provider
    ? canViewExactLocation({
        viewer: user,
        providerOwnerUserId: provider.ownerUserId,
        isResidential: location.isResidential,
        locationId: location.id,
        viewerBookings: [booking],
      })
    : false;

  return okJson({
    booking,
    charger,
    provider: provider
      ? {
          id: provider.id,
          displayName: provider.displayName,
          providerType: provider.providerType,
          verificationStatus: provider.verificationStatus,
        }
      : null,
    location: location
      ? {
          id: location.id,
          name: location.name,
          areaLabel: location.areaLabel,
          isResidential: location.isResidential,
          isExactLocationRevealed: revealExact,
          addressLine1: revealExact ? location.addressLine1 : undefined,
          postalCode: revealExact ? location.postalCode : undefined,
          accessInstructions: revealExact ? location.accessInstructions : undefined,
          parkingNotes: location.parkingNotes,
        }
      : null,
    vehicle,
    payment,
    session,
    review,
    events,
    roleContext: { isCustomer, isProvider, isAdmin },
  });
}
