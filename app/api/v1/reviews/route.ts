import { getCurrentUser } from "@/lib/auth/session";
import { DomainError } from "@/features/bookings/service";
import { createReviewService } from "@/features/reviews/service";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { reviewCreateSchema } from "@/lib/validation/schemas";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mine = searchParams.get("mine") === "true";
  const db = getSandboxDb();

  if (mine) {
    const user = await getCurrentUser();
    if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
    const reviews = db.reviews.filter((r) => r.customerId === user.id);
    const eligibleBookings = db.bookings.filter(
      (b) =>
        b.customerId === user.id &&
        b.status === "completed" &&
        !db.reviews.some((r) => r.bookingId === b.id)
    );
    return okJson({ reviews, eligibleBookings });
  }

  const chargerId = searchParams.get("chargerId");
  const reviews = db.reviews.filter(
    (r) =>
      r.moderationStatus === "published" && (!chargerId || r.chargerId === chargerId)
  );
  return okJson({ reviews });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  const parsed = reviewCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid review.", 400);
  }

  try {
    const db = getSandboxDb();
    const review = createReviewService({
      db,
      customer: user,
      ...parsed.data,
    });
    return okJson({ review }, 201);
  } catch (err) {
    if (err instanceof DomainError) return errJson(err.code, err.message, err.status);
    return errJson("REVIEW_ERROR", "Unable to submit review.", 500);
  }
}
