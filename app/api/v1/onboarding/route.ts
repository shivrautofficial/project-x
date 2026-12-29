import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { appendAuditLog, getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { makeId } from "@/lib/utils";
import { onboardingSchema } from "@/lib/validation/schemas";
import type { Provider } from "@/types/domain";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errJson("INVALID_JSON", "Invalid request body.", 400);
  }

  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid onboarding data.", 400);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const providerType = parsed.data.mode === "business_provider"
      ? "commercial"
      : parsed.data.mode === "private_provider"
        ? "private"
        : null;
    if (providerType) {
      // Verify trusted admin role-assignment client BEFORE inserting provider rows
      // so missing SUPABASE_SERVICE_ROLE_KEY never leaves orphaned provider records.
      let admin;
      try {
        admin = createSupabaseAdminClient();
      } catch {
        return errJson("SERVER_AUTH_CONFIGURATION", "Trusted role assignment is not configured.", 500);
      }

      const { data: existing } = await supabase
        .from("providers")
        .select("id")
        .eq("owner_user_id", user.id)
        .eq("provider_type", providerType)
        .maybeSingle();
      let provider = existing;
      if (!provider) {
        const { data, error } = await supabase
          .from("providers")
          .insert({
            owner_user_id: user.id,
            provider_type: providerType,
            display_name: parsed.data.displayName ||
              (providerType === "commercial" ? `${user.fullName} Stations` : `${user.fullName}'s Charger`),
            legal_name: parsed.data.legalName || null,
            business_registration_no: parsed.data.businessRegistrationNo || null,
            gst_number: parsed.data.gstNumber || null,
            bio: parsed.data.bio || null,
            verification_status: "not_submitted",
          })
          .select("*")
          .single();
        if (error) return errJson("PROVIDER_CREATE_FAILED", "Unable to create provider profile.", 500);
        provider = data;
        await supabase.from("provider_members").insert({
          provider_id: data.id,
          user_id: user.id,
          member_role: "owner",
          status: "active",
        });
      }
      const role = parsed.data.mode;
      const { error: roleError } = await admin
        .from("user_roles")
        .upsert({ user_id: user.id, role }, { onConflict: "user_id,role" });
      if (roleError) {
        return errJson("ROLE_ASSIGN_FAILED", "Unable to assign provider capability.", 500);
      }
      await supabase.from("profiles").update({
        preferred_city_id: parsed.data.preferredCityId || null,
        onboarding_completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", user.id);
      await supabase.from("audit_logs").insert({
        actor_user_id: user.id,
        actor_role: role,
        action: "onboarding.completed",
        entity_type: "provider",
        entity_id: provider?.id,
        metadata: { mode: parsed.data.mode },
      });
      return okJson({ provider });
    }

    // Customer-only onboarding path in Supabase mode — never fall through to sandbox store.
    await supabase.from("profiles").update({
      preferred_city_id: parsed.data.preferredCityId || null,
      onboarding_completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("id", user.id);
    await supabase.from("audit_logs").insert({
      actor_user_id: user.id,
      actor_role: "customer",
      action: "onboarding.completed",
      entity_type: "profile",
      entity_id: user.id,
      metadata: { mode: parsed.data.mode },
    });
    return okJson({ user });
  }

  const db = getSandboxDb();
  const profile = db.profiles.find((p) => p.id === user.id);
  if (!profile) return errJson("NOT_FOUND", "Profile not found.", 404);

  const now = new Date().toISOString();
  if (parsed.data.preferredCityId) {
    profile.preferredCityId = parsed.data.preferredCityId;
  }
  if (!profile.capabilities.includes("customer")) {
    profile.capabilities.push("customer");
  }
  profile.onboardingCompletedAt = profile.onboardingCompletedAt || now;
  profile.updatedAt = now;

  let provider: Provider | undefined;

  if (parsed.data.mode === "private_provider" || parsed.data.mode === "business_provider") {
    const cap = parsed.data.mode;
    if (!profile.capabilities.includes(cap)) {
      profile.capabilities.push(cap);
    }

    const providerType = cap === "business_provider" ? "commercial" : "private";
    provider = db.providers.find(
      (p) => p.ownerUserId === profile.id && p.providerType === providerType
    );

    if (!provider) {
      provider = {
        id: makeId("prv"),
        ownerUserId: profile.id,
        providerType,
        displayName:
          parsed.data.displayName ||
          (providerType === "commercial" ? `${profile.fullName} Stations` : `${profile.fullName}'s Charger`),
        legalName: parsed.data.legalName,
        businessRegistrationNo: parsed.data.businessRegistrationNo,
        gstNumber: parsed.data.gstNumber,
        bio: parsed.data.bio,
        verificationStatus: "not_submitted",
        createdAt: now,
        updatedAt: now,
      };
      db.providers.unshift(provider);
      db.providerMembers.push({
        id: makeId("pm"),
        providerId: provider.id,
        userId: profile.id,
        memberRole: "owner",
        status: "active",
        createdAt: now,
      });
    }
  }

  appendAuditLog(db, {
    actorUserId: profile.id,
    actorRole: profile.capabilities.join(","),
    action: "onboarding.completed",
    entityType: "profile",
    entityId: profile.id,
    metadata: { mode: parsed.data.mode, providerId: provider?.id },
  });

  persistSandboxDb();
  return okJson({ user: profile, provider });
}
