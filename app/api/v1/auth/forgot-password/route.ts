import { errJson, okJson } from "@/lib/http/response";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAuthCallbackUrl } from "@/lib/auth/redirects";
import { z } from "zod";

const forgotPasswordSchema = z.object({
  email: z.string().email().trim().toLowerCase(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errJson("INVALID_JSON", "Invalid request body.", 400);
  }

  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", "Enter a valid email address.", 400);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: getAuthCallbackUrl(request.url, "/reset-password"),
    });
    if (error) {
      return errJson("RESET_REQUEST_FAILED", "Unable to request password reset.", 400);
    }
  }

  return okJson({ ok: true });
}
