import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { isProviderCapabilityUser } from "@/lib/permissions";
import { appendAuditLog, getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { makeId } from "@/lib/utils";
import { verificationSubmitSchema } from "@/lib/validation/schemas";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { logEvent, reportException } from "@/lib/observability/logger";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  if (!isProviderCapabilityUser(user)) {
    return errJson("FORBIDDEN", "Provider onboarding required.", 403);
  }

  const parsed = verificationSubmitSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid verification submission.", 400);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: provider, error: providerError } = await supabase
      .from("providers")
      .select("*")
      .eq("owner_user_id", user.id)
      .limit(1)
      .maybeSingle();
    if (providerError || !provider) return errJson("PROVIDER_NOT_FOUND", "Provider profile not found.", 404);
    const { data: record, error } = await supabase
      .from("verification_records")
      .insert({
        provider_id: provider.id,
        submitted_by_user_id: user.id,
        provider_type: provider.provider_type,
        status: "pending",
        document_refs: parsed.data.documentRefs,
        safety_declaration_accepted: parsed.data.safetyDeclarationAccepted,
        notes: parsed.data.notes || null,
      })
      .select("*")
      .single();
    if (error) {
      reportException(error, "provider.verification.submit_failed", request, {
        route: "/api/v1/provider/verification",
        code: "VERIFICATION_SUBMIT_FAILED",
        status: 500,
      });
      return errJson("VERIFICATION_SUBMIT_FAILED", "Unable to submit verification.", 500);
    }
    await supabase
      .from("providers")
      .update({ verification_status: "pending", updated_at: new Date().toISOString() })
      .eq("id", provider.id);
    await supabase.from("audit_logs").insert({
      actor_user_id: user.id,
      actor_role: "provider",
      action: "verification.submitted",
      entity_type: "verification_record",
      entity_id: record.id,
      metadata: { providerId: provider.id },
    });
    logEvent("info", "provider.verification.submitted", request, {
      route: "/api/v1/provider/verification",
      operation: "submitted",
      status: 201,
    });
    return okJson({ record, verificationStatus: "pending" }, 201);
  }

  const db = getSandboxDb();
  const provider = db.providers.find((p) => p.ownerUserId === user.id);
  if (!provider) return errJson("PROVIDER_NOT_FOUND", "Provider profile not found.", 404);

  const now = new Date().toISOString();
  const record = {
    id: makeId("ver"),
    providerId: provider.id,
    submittedByUserId: user.id,
    providerType: provider.providerType,
    status: "pending" as const,
    documentRefs: parsed.data.documentRefs,
    safetyDeclarationAccepted: parsed.data.safetyDeclarationAccepted,
    notes: parsed.data.notes,
    submittedAt: now,
  };

  provider.verificationStatus = "pending";
  provider.updatedAt = now;
  db.verificationRecords.unshift(record);

  appendAuditLog(db, {
    actorUserId: user.id,
    action: "verification.submitted",
    entityType: "verification_record",
    entityId: record.id,
    metadata: { providerId: provider.id },
  });

  persistSandboxDb();
  logEvent("info", "provider.verification.submitted", request, {
    route: "/api/v1/provider/verification",
    operation: "submitted",
    status: 201,
  });
  return okJson({ record, verificationStatus: provider.verificationStatus }, 201);
}
