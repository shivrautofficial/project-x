import { getCurrentUser } from "@/lib/auth/session";
import { DomainError } from "@/features/bookings/service";
import { addReviewResponseService } from "@/features/reviews/service";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { reviewResponseSchema } from "@/lib/validation/schemas";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  const { id } = await context.params;

  const parsed = reviewResponseSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid response.", 400);
  }

  try {
    const db = getSandboxDb();
    const review = addReviewResponseService({
      db,
      actor: user,
      reviewId: id,
      body: parsed.data.body,
    });
    return okJson({ review });
  } catch (err) {
    if (err instanceof DomainError) return errJson(err.code, err.message, err.status);
    return errJson("ERROR", "Unable to post response.", 500);
  }
}
