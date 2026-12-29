import { errJson, okJson } from "@/lib/http/response";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { z } from "zod";

const resetPasswordSchema = z.object({
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errJson("INVALID_JSON", "Invalid request body.", 400);
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", "Password must be 8 to 128 characters.", 400);
  }

  if (!isSupabaseConfigured()) {
    return errJson("NOT_AVAILABLE", "Password reset requires Supabase mode.", 400);
  }

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return errJson("UNAUTHORIZED", "Recovery session is missing or expired.", 401);

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return errJson("PASSWORD_UPDATE_FAILED", "Unable to reset password.", 400);

  return okJson({ ok: true });
}
