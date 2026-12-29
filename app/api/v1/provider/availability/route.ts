import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { errJson, okJson } from "@/lib/http/response";
import { z } from "zod";

const availabilitySchema = z.object({
  chargerId: z.string().uuid(),
  dayOfWeek: z.number().int().min(0).max(6),
  startMinute: z.number().int().min(0).max(1439),
  endMinute: z.number().int().min(1).max(1440),
  isAvailable: z.boolean(),
});

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errJson("INVALID_JSON", "Invalid request body.", 400);
  }
  const parsed = availabilitySchema.safeParse(body);
  if (!parsed.success) return errJson("VALIDATION_ERROR", "Invalid availability window.", 400);
  if (parsed.data.endMinute <= parsed.data.startMinute) {
    return errJson("INVALID_WINDOW", "End time must be after start time.", 400);
  }

  if (!isSupabaseConfigured()) return okJson({ rule: parsed.data });

  const supabase = await createSupabaseServerClient();
  const { data: charger } = await supabase
    .from("chargers")
    .select("id,provider_id")
    .eq("id", parsed.data.chargerId)
    .maybeSingle();
  if (!charger) return errJson("CHARGER_NOT_FOUND", "Charger not found.", 404);
  const { data: provider } = await supabase
    .from("providers")
    .select("owner_user_id")
    .eq("id", charger.provider_id)
    .maybeSingle();
  const { data: member } = await supabase
    .from("provider_members")
    .select("member_role")
    .eq("provider_id", charger.provider_id)
    .eq("user_id", user.id)
    .eq("status", "active")
    .in("member_role", ["owner", "manager", "operator"])
    .maybeSingle();
  if (provider?.owner_user_id !== user.id && !member) {
    return errJson("FORBIDDEN", "You cannot modify another provider's availability.", 403);
  }

  const { data: blocking } = await supabase
    .from("bookings")
    .select("id")
    .eq("charger_id", parsed.data.chargerId)
    .in("status", ["confirmed", "in_progress"])
    .limit(1);
  if (!parsed.data.isAvailable && blocking && blocking.length > 0) {
    return errJson("ACTIVE_BOOKINGS", "Temporarily closing a charger with active bookings is not allowed.", 409);
  }

  const { data, error } = await supabase
    .from("availability_rules")
    .upsert({
      charger_id: parsed.data.chargerId,
      day_of_week: parsed.data.dayOfWeek,
      start_minute: parsed.data.startMinute,
      end_minute: parsed.data.endMinute,
      is_available: parsed.data.isAvailable,
    }, { onConflict: "charger_id,day_of_week" })
    .select("*")
    .single();
  if (error) return errJson("AVAILABILITY_UPDATE_FAILED", "Unable to update availability.", 500);
  return okJson({ rule: data });
}
