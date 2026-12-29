import { getCurrentUser } from "@/lib/auth/session";
import { getPublicIntegrationFlags } from "@/lib/env";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const user = await getCurrentUser();
  return okJson({
    user,
    integrations: getPublicIntegrationFlags(),
  });
}

const profilePatchSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(20).optional(),
  preferredCityId: z.string().trim().optional(),
});

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Authentication required.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errJson("INVALID_JSON", "Invalid request body.", 400);
  }

  const parsed = profilePatchSchema.safeParse(body);
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid fields.", 400);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("profiles")
      .update({
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        preferred_city_id: parsed.data.preferredCityId,
      })
      .eq("id", user.id)
      .select("*")
      .single();
    if (error) return errJson("PROFILE_UPDATE_FAILED", "Unable to update profile.", 500);
    return okJson({ user: await getCurrentUser() || data });
  }

  const db = getSandboxDb();
  const target = db.profiles.find((p) => p.id === user.id);
  if (!target) return errJson("NOT_FOUND", "Profile not found.", 404);

  if (parsed.data.fullName !== undefined) target.fullName = parsed.data.fullName;
  if (parsed.data.phone !== undefined) target.phone = parsed.data.phone;
  if (parsed.data.preferredCityId !== undefined) target.preferredCityId = parsed.data.preferredCityId;
  target.updatedAt = new Date().toISOString();
  persistSandboxDb();

  return okJson({ user: target });
}
