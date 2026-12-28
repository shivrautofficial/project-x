import crypto from "crypto";
import { cookies } from "next/headers";
import { getSessionSecret, isSupabaseConfigured } from "@/lib/env";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile, UserCapability } from "@/types/domain";

export const SESSION_COOKIE_NAME = "urja_session";

interface SessionPayload {
  uid: string;
  iat: number;
  exp: number;
}

export function signSessionToken(userId: string, ttlSeconds = 60 * 60 * 24 * 7): string {
  const payload: SessionPayload = {
    uid: userId,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded, "utf8")
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded, "utf8")
    .digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed.uid || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<Profile | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);

      const capabilities: UserCapability[] =
        roles && roles.length > 0
          ? roles.map((r) => r.role as UserCapability)
          : ["customer"];

      return {
        id: user.id,
        email: profile?.email || user.email || "",
        fullName: profile?.full_name || user.user_metadata?.full_name || "URJA User",
        phone: profile?.phone || undefined,
        avatarUrl: profile?.avatar_url || undefined,
        preferredCityId: profile?.preferred_city_id || undefined,
        capabilities,
        isActive: profile?.is_active ?? true,
        onboardingCompletedAt: profile?.onboarding_completed_at || undefined,
        createdAt: profile?.created_at || new Date().toISOString(),
        updatedAt: profile?.updated_at || new Date().toISOString(),
      };
    } catch {
      return null;
    }
  }

  // Sandbox mode HTTP-only signed cookie lookup
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const db = getSandboxDb();
  const user = db.profiles.find((p) => p.id === payload.uid && p.isActive);
  return user || null;
}

export function cookieOptions(maxAgeSeconds = 60 * 60 * 24 * 7) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
