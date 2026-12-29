import type { SupabaseClient } from "@supabase/supabase-js";
import { logEvent } from "@/lib/observability/logger";

type NewNotification = {
  type:
    | "booking_requested"
    | "booking_accepted"
    | "booking_declined"
    | "booking_cancelled"
    | "booking_confirmed"
    | "payment_successful"
    | "payment_failed"
    | "verification_updated";
  entity_id: string;
};

export async function insertNotificationOnce(
  supabase: SupabaseClient,
  notification: NewNotification
): Promise<void> {
  const parameters = {
    p_type: notification.type,
    p_entity_id: notification.entity_id,
  };

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const { error } = await supabase.rpc("create_authorized_notification", parameters);
      if (!error) return;

      const retryable = error.code.startsWith("08") || error.code.startsWith("40");
      if (!retryable || attempt === 1) {
        logEvent("error", "notification.persistence.failed", undefined, {
          code: error.code,
          operation: notification.type,
        });
        return;
      }
    } catch {
      if (attempt === 1) {
        logEvent("error", "notification.persistence.failed", undefined, {
          code: "RETRY_EXHAUSTED",
          operation: notification.type,
        });
        return;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
