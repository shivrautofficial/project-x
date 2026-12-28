import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { isProviderCapabilityUser } from "@/lib/permissions";
import { appendAuditLog, getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { makeId } from "@/lib/utils";
import { verificationSubmitSchema } from "@/lib/validation/schemas";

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
  return okJson({ record, verificationStatus: provider.verificationStatus }, 201);
}
