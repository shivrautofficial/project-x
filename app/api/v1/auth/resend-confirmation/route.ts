import { z } from "zod";
import { getAuthCallbackUrl } from "@/lib/auth/redirects";
import { errJson, okJson } from "@/lib/http/response";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const resendSchema = z.object({
  email: z.string().trim().email().transform((email) => email.toLowerCase()),
});

export async function POST(request: Request) {
  const parsed = resendSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", "Enter a valid email address.", 400);
  }
  if (!isSupabaseConfigured()) {
    return errJson("AUTH_UNAVAILABLE", "Email verification requires Supabase Auth.", 503);
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: { emailRedirectTo: getAuthCallbackUrl(request.url, "/app/dashboard") },
  });
  if (error) {
    return errJson("RESEND_FAILED", "Unable to resend the verification email. Try again later.", 502);
  }

  return okJson({ ok: true });
}
