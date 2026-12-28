import { cookies } from "next/headers";
import { cookieOptions, SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { verifyPassword } from "@/lib/store/seed-data";
import { loginSchema } from "@/lib/validation/schemas";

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

  const db = getSandboxDb();
  const email = parsed.data.email.toLowerCase();
  const user = db.profiles.find((p) => p.email.toLowerCase() === email);
  if (!user || !user.isActive) {
    return errJson("INVALID_CREDENTIALS", "Invalid email or password.", 401);
  }

  const pass = db.passwords.find((pw) => pw.userId === user.id);
  if (!pass || !verifyPassword(parsed.data.password, pass.salt, pass.hash)) {
    return errJson("INVALID_CREDENTIALS", "Invalid email or password.", 401);
  }

  const token = signSessionToken(user.id);
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, cookieOptions());

  return okJson({ user });
}
