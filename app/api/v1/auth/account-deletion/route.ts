import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { errJson, okJson } from "@/lib/http/response";
import { z } from "zod";

const requestSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return errJson("VALIDATION_ERROR", "Invalid deletion request.", 400);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: existing, error: existingError } = await supabase
      .from("account_deletion_requests")
      .select("id,status")
      .eq("user_id", user.id)
      .maybeSingle();
    if (existingError) {
      return errJson("DELETION_REQUEST_FAILED", "Unable to load deletion request.", 500);
    }
    if (existing) return okJson({ status: existing.status }, 200);

    const { error } = await supabase
      .from("account_deletion_requests")
      .insert({
        user_id: user.id,
        reason: parsed.data.reason || null,
      });
    if (error?.code === "23505") {
      const { data: racedRequest, error: racedError } = await supabase
        .from("account_deletion_requests")
        .select("status")
        .eq("user_id", user.id)
        .maybeSingle();
      if (racedError || !racedRequest) {
        return errJson("DELETION_REQUEST_FAILED", "Unable to submit deletion request.", 500);
      }
      return okJson({ status: racedRequest.status }, 200);
    }
    if (error) return errJson("DELETION_REQUEST_FAILED", "Unable to submit deletion request.", 500);
  }

  return okJson({ status: "pending" }, 201);
}
