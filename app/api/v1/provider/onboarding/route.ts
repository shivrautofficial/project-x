import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { errJson, okJson } from "@/lib/http/response";
import { z } from "zod";

const draftSchema = z.object({
  providerType: z.enum(["private", "commercial"]).optional(),
  step: z.string().trim().min(1).max(40).optional(),
  draft: z.record(z.string(), z.unknown()).default({}),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  if (!isSupabaseConfigured()) return okJson({ draft: null });

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("provider_onboarding_drafts")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return errJson("DRAFT_LOAD_FAILED", "Unable to load onboarding draft.", 500);
  return okJson({ draft: data });
}

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errJson("INVALID_JSON", "Invalid request body.", 400);
  }
  const parsed = draftSchema.safeParse(body);
  if (!parsed.success) return errJson("VALIDATION_ERROR", "Invalid onboarding draft.", 400);

  if (!isSupabaseConfigured()) return okJson({ draft: parsed.data }, 200);

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("provider_onboarding_drafts")
    .upsert({
      user_id: user.id,
      provider_type: parsed.data.providerType || null,
      draft: parsed.data.draft,
      step: parsed.data.step || "profile",
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" })
    .select("*")
    .single();
  if (error) return errJson("DRAFT_SAVE_FAILED", "Unable to save onboarding draft.", 500);
  return okJson({ draft: data });
}
