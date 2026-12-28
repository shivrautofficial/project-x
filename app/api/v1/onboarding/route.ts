import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { appendAuditLog, getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { makeId } from "@/lib/utils";
import { onboardingSchema } from "@/lib/validation/schemas";
import type { Provider } from "@/types/domain";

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
