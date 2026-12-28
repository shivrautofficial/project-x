import { DomainError } from "@/features/bookings/service";
import { appendNotification, persistSandboxDb } from "@/lib/store/sandbox-store";
import type { SandboxDatabase } from "@/lib/store/seed-data";
import { canManageProvider } from "@/lib/permissions";
import { makeId } from "@/lib/utils";
import type { Profile, Review } from "@/types/domain";

export function createReviewService(args: {
  db: SandboxDatabase;
  customer: Profile;
  bookingId: string;
  rating: number;
  comment: string;
}): Review {
  const { db, customer, bookingId, rating, comment } = args;

  const booking = db.bookings.find((b) => b.id === bookingId);
  if (!booking) throw new DomainError("BOOKING_NOT_FOUND", "Booking not found.", 404);
  if (booking.customerId !== customer.id) {
    throw new DomainError("FORBIDDEN", "You can only review your own bookings.", 403);
  }
  if (booking.status !== "completed") {
    throw new DomainError(
      "BOOKING_NOT_COMPLETED",
      "Reviews are permitted only after a charging session is completed.",
      422
    );
  }

  const existing = db.reviews.find((r) => r.bookingId === bookingId);
  if (existing) {
    throw new DomainError("REVIEW_EXISTS", "You have already reviewed this booking.", 409);
  }

  const review: Review = {
    id: makeId("rev"),
    bookingId: booking.id,
    chargerId: booking.chargerId,
    providerId: booking.providerId,
    customerId: customer.id,
    customerName: customer.fullName,
    rating,
    comment,
    moderationStatus: "published",
    reportCount: 0,
    isDemo: Boolean(booking.isDemo || customer.isDemo),
    createdAt: new Date().toISOString(),
  };

  db.reviews.unshift(review);

  const provider = db.providers.find((p) => p.id === booking.providerId);
  if (provider) {
    appendNotification(db, {
      userId: provider.ownerUserId,
      type: "review_received",
      title: `New ${rating}-star review`,
      body: `${customer.fullName} reviewed ${booking.referenceCode}.`,
      href: "/provider/reviews",
      channel: "in_app",
      deliveryStatus: "delivered",
    });
  }

  persistSandboxDb();
  return review;
}

export function addReviewResponseService(args: {
  db: SandboxDatabase;
  actor: Profile;
  reviewId: string;
  body: string;
}): Review {
  const { db, actor, reviewId, body } = args;
  const review = db.reviews.find((r) => r.id === reviewId);
  if (!review) throw new DomainError("REVIEW_NOT_FOUND", "Review not found.", 404);

  const provider = db.providers.find((p) => p.id === review.providerId);
  if (!canManageProvider(actor, provider)) {
    throw new DomainError("FORBIDDEN", "Only the hosting provider can respond to this review.", 403);
  }

  review.response = {
    providerId: review.providerId,
    body,
    createdAt: new Date().toISOString(),
  };
  persistSandboxDb();
  return review;
}
