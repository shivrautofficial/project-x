import { getCurrentUser } from "@/lib/auth/session";
import { createSandboxCheckoutService, DomainError } from "@/features/bookings/service";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { z } from "zod";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  const parsed = z
    .object({ bookingId: z.string().min(1) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errJson("VALIDATION_ERROR", "bookingId is required.", 400);

  const idempotencyKey = request.headers.get("Idempotency-Key") || undefined;

  try {
    const db = getSandboxDb();
    const result = await createSandboxCheckoutService({
      db,
      customer: user,
      bookingId: parsed.data.bookingId,
      idempotencyKey,
    });
    return okJson(result);
  } catch (err) {
    if (err instanceof DomainError) return errJson(err.code, err.message, err.status);
    return errJson("CHECKOUT_ERROR", "Could not initialize sandbox checkout.", 500);
  }
}
