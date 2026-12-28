import { cookies } from "next/headers";
import { cookieOptions, SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { appendAuditLog, appendNotification, getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { hashPassword } from "@/lib/store/seed-data";
import { makeId } from "@/lib/utils";
import { registerSchema } from "@/lib/validation/schemas";
import type { Profile } from "@/types/domain";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errJson("INVALID_JSON", "Invalid request body.", 400);
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid fields.", 400, parsed.error.issues);
  }

  const db = getSandboxDb();
  const email = parsed.data.email.toLowerCase();
  if (db.profiles.some((p) => p.email.toLowerCase() === email)) {
    return errJson("EMAIL_EXISTS", "An account with this email already exists.", 409);
  }

  const now = new Date().toISOString();
  const userId = makeId("usr");
  const { salt, hash } = hashPassword(parsed.data.password);

  // Server strictly assigns base `customer` capability — never trusts client roles.
  const profile: Profile = {
    id: userId,
    email,
    fullName: parsed.data.fullName,
    phone: parsed.data.phone,
    preferredCityId: parsed.data.preferredCityId || "bengaluru",
    capabilities: ["customer"],
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  db.profiles.push(profile);
  db.passwords.push({ userId, salt, hash });

  appendNotification(db, {
    userId,
    type: "booking_reminder",
    title: "Welcome to URJA",
    body: "Add your EV specifications to see verified compatibility, or activate provider capabilities from onboarding.",
    href: "/onboarding",
    channel: "in_app",
    deliveryStatus: "delivered",
  });

  appendAuditLog(db, {
    actorUserId: userId,
    actorRole: "customer",
    action: "auth.registered",
    entityType: "profile",
    entityId: userId,
    metadata: { mode: "sandbox" },
  });

  persistSandboxDb();

  const token = signSessionToken(userId);
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, cookieOptions());

  return okJson({ user: profile }, 201);
}
