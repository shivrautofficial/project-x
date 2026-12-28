import { getCurrentUser } from "@/lib/auth/session";
import { DomainError, performBookingActionService } from "@/features/bookings/service";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { bookingActionSchema } from "@/lib/validation/schemas";

export async function POST(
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
    return errJson("INVALID_JSON", "Invalid request body.", 400);
  }

  const parsed = bookingActionSchema.safeParse(body);
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid action.", 400);
  }

  try {
    const db = getSandboxDb();
    const result = await performBookingActionService({
      db,
      actor: user,
      bookingId: id,
      ...parsed.data,
    });
    return okJson(result);
  } catch (err) {
    if (err instanceof DomainError) return errJson(err.code, err.message, err.status);
    return errJson("ACTION_FAILED", err instanceof Error ? err.message : "Action failed.", 400);
  }
}
