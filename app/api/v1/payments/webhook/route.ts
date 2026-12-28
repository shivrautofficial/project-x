import { DomainError, processPaymentWebhookService } from "@/features/bookings/service";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb } from "@/lib/store/sandbox-store";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature =
    request.headers.get("x-urja-signature") ||
    request.headers.get("x-razorpay-signature") ||
    request.headers.get("stripe-signature");

  try {
    const db = getSandboxDb();
    const result = await processPaymentWebhookService({
      db,
      rawBody,
      signature,
    });
    return okJson(result);
  } catch (err) {
    if (err instanceof DomainError) return errJson(err.code, err.message, err.status);
    return errJson("WEBHOOK_ERROR", "Webhook processing failed.", 500);
  }
}
