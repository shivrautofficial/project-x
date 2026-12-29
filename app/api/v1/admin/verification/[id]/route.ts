import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { canApproveVerification } from "@/lib/permissions";
import { appendAuditLog, appendNotification, getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { insertNotificationOnce } from "@/lib/notifications";

const decisionSchema = z.object({
  status: z.enum(["under_review", "verified", "rejected", "suspended"]),
  reviewNote: z.string().trim().max(500).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  if (!canApproveVerification(user)) {
    return errJson("FORBIDDEN", "Admin or staff role required to review verification.", 403);
  }

  const { id } = await context.params;
  const parsed = decisionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid decision.", 400);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: record, error: recordError } = await supabase
      .from("verification_records")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (recordError || !record) return errJson("NOT_FOUND", "Verification submission not found.", 404);
    const now = new Date().toISOString();
    const providerStatus = parsed.data.status === "verified"
      ? "verified"
      : parsed.data.status;
    const { data: updatedRecord, error: updateRecordError } = await supabase
      .from("verification_records")
      .update({
        status: providerStatus,
        reviewed_by_user_id: user.id,
        review_note: parsed.data.reviewNote || null,
        reviewed_at: now,
      })
      .eq("id", id)
      .select("*")
      .single();
    if (updateRecordError) return errJson("VERIFICATION_UPDATE_FAILED", "Unable to record decision.", 500);
    const { error: providerError } = await supabase
      .from("providers")
      .update({
        verification_status: providerStatus,
        verified_at: providerStatus === "verified" ? now : null,
        rejection_reason: providerStatus === "rejected" ? parsed.data.reviewNote || null : null,
        updated_at: now,
      })
      .eq("id", record.provider_id);
    if (providerError) return errJson("PROVIDER_UPDATE_FAILED", "Unable to update provider status.", 500);
    await insertNotificationOnce(supabase, {
      type: "verification_updated",
      entity_id: id,
    });
    await supabase.from("audit_logs").insert({
      actor_user_id: user.id,
      actor_role: "admin",
      action: `verification.${providerStatus}`,
      entity_type: "provider",
      entity_id: record.provider_id,
      metadata: { recordId: id, note: parsed.data.reviewNote || null },
    });
    return okJson({ record: updatedRecord });
  }

  const db = getSandboxDb();
  const record = db.verificationRecords.find((v) => v.id === id);
  if (!record) return errJson("NOT_FOUND", "Verification submission not found.", 404);

  const provider = db.providers.find((p) => p.id === record.providerId);
  if (!provider) return errJson("NOT_FOUND", "Provider not found.", 404);

  const now = new Date().toISOString();
  record.status = parsed.data.status;
  record.reviewedByUserId = user.id;
  record.reviewNote = parsed.data.reviewNote;
  record.reviewedAt = now;

  provider.verificationStatus = parsed.data.status;
  provider.updatedAt = now;
  if (parsed.data.status === "verified") {
    provider.verifiedAt = now;
    provider.rejectionReason = undefined;
  } else if (parsed.data.status === "rejected") {
    provider.rejectionReason = parsed.data.reviewNote;
  }

  appendNotification(db, {
    userId: provider.ownerUserId,
    type: "verification_updated",
    title: `Verification status: ${parsed.data.status.replace("_", " ")}`,
    body: parsed.data.reviewNote || `Your provider verification is now '${parsed.data.status}'.`,
    href: "/provider/verification",
    channel: "in_app",
    deliveryStatus: "delivered",
  });

  appendAuditLog(db, {
    actorUserId: user.id,
    actorRole: user.capabilities.join(","),
    action: `verification.${parsed.data.status}`,
    entityType: "provider",
    entityId: provider.id,
    metadata: { recordId: record.id, note: parsed.data.reviewNote },
  });

  persistSandboxDb();
  return okJson({ record, provider });
}
