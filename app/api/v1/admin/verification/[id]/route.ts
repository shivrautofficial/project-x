import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { canApproveVerification } from "@/lib/permissions";
import { appendAuditLog, appendNotification, getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { z } from "zod";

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
