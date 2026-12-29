import { cookies } from "next/headers";
import { cookieOptions, SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { verifyPassword } from "@/lib/store/seed-data";
import { loginSchema } from "@/lib/validation/schemas";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { logEvent } from "@/lib/observability/logger";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errJson("INVALID_JSON", "Invalid request body.", 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid credentials.", 400);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    if (error || !data.user) {
      logEvent("warn", "auth.login.rejected", request, {
        route: "/api/v1/auth/login",
        code: error?.code === "email_not_confirmed" ? "EMAIL_NOT_CONFIRMED" : "INVALID_CREDENTIALS",
        status: error?.code === "email_not_confirmed" ? 403 : 401,
      });
      if (error?.code === "email_not_confirmed") {
        return errJson(
          "EMAIL_NOT_CONFIRMED",
          "Verify your email address before signing in. You can request a new verification link.",
          403
        );
      }
      return errJson("INVALID_CREDENTIALS", "Invalid email or password.", 401);
    }

    const user = await getCurrentUser();
    if (!user) return errJson("AUTH_PROFILE_MISSING", "Your account profile is unavailable.", 403);
    return okJson({ user });
  }

  const db = getSandboxDb();
  const email = parsed.data.email.toLowerCase();
  const user = db.profiles.find((p) => p.email.toLowerCase() === email);
  if (!user || !user.isActive) {
    logEvent("warn", "auth.login.rejected", request, {
      route: "/api/v1/auth/login",
      code: "INVALID_CREDENTIALS",
      status: 401,
    });
    return errJson("INVALID_CREDENTIALS", "Invalid email or password.", 401);
  }

  const pass = db.passwords.find((pw) => pw.userId === user.id);
  if (!pass || !verifyPassword(parsed.data.password, pass.salt, pass.hash)) {
    logEvent("warn", "auth.login.rejected", request, {
      route: "/api/v1/auth/login",
      code: "INVALID_CREDENTIALS",
      status: 401,
    });
    return errJson("INVALID_CREDENTIALS", "Invalid email or password.", 401);
  }

  const token = signSessionToken(user.id);
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, cookieOptions());

  return okJson({ user });
}
