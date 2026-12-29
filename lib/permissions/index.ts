import type { Profile, Provider, UserCapability, Booking } from "@/types/domain";

export function hasCapability(
  profile: Pick<Profile, "capabilities"> | null | undefined,
  capability: UserCapability
): boolean {
  if (!profile) return false;
  return profile.capabilities.includes(capability);
}

export function hasAnyCapability(
  profile: Pick<Profile, "capabilities"> | null | undefined,
  capabilities: UserCapability[]
): boolean {
  if (!profile) return false;
  return capabilities.some((cap) => profile.capabilities.includes(cap));
}

export function canAccessAdmin(profile: Pick<Profile, "capabilities"> | null | undefined): boolean {
  return hasAnyCapability(profile, ["admin", "staff", "support_agent"]);
}

export function canApproveVerification(
  profile: Pick<Profile, "capabilities"> | null | undefined
): boolean {
  return hasAnyCapability(profile, ["admin", "staff"]);
}

export function isProviderCapabilityUser(
  profile: Pick<Profile, "capabilities"> | null | undefined
): boolean {
  return hasAnyCapability(profile, ["private_provider", "business_provider", "admin"]);
}

export function canManageProvider(
  profile: Pick<Profile, "id" | "capabilities"> | null | undefined,
  provider: Pick<Provider, "ownerUserId"> | null | undefined
): boolean {
  if (!profile || !provider) return false;
  if (hasCapability(profile, "admin")) return true;
  return provider.ownerUserId === profile.id;
}

export function canPublishProviderInfrastructure(
  provider: Pick<Provider, "verificationStatus"> | null | undefined
): boolean {
  return provider?.verificationStatus === "verified";
}

/**
 * Residential locations stay masked publicly. Exact address & coordinates are
 * revealed ONLY to the owning provider, admin/staff, or a customer with an
 * authorised confirmed/in_progress/completed booking at that location.
 */
export function canViewExactLocation(args: {
  viewer: Pick<Profile, "id" | "capabilities"> | null | undefined;
  providerOwnerUserId: string;
  isResidential: boolean;
  locationId: string;
  viewerBookings?: Array<Pick<Booking, "locationId" | "customerId" | "status">>;
}): boolean {
  if (!args.isResidential) return true;
  if (!args.viewer) return false;
  if (hasAnyCapability(args.viewer, ["admin", "staff"])) return true;
  if (args.viewer.id === args.providerOwnerUserId) return true;

  const eligibleStatuses = new Set(["confirmed", "in_progress", "completed"]);
  return Boolean(
    args.viewerBookings?.some(
      (b) =>
        b.locationId === args.locationId &&
        b.customerId === args.viewer?.id &&
        eligibleStatuses.has(b.status)
    )
  );
}
