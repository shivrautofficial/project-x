import fs from "fs";
import path from "path";
import { createInitialSandboxDatabase, type SandboxDatabase } from "./seed-data";
import { isBookingBlocking } from "@/features/bookings/state-machine";
import { makeId } from "@/lib/utils";
import type {
  AuditLog,
  Booking,
  Charger,
  NotificationItem,
  ProviderBalanceSummary,
  PublicChargerView,
  Review,
  Vehicle,
} from "@/types/domain";
import { evaluateCompatibility } from "@/features/vehicles/compatibility";
import { canViewExactLocation } from "@/lib/permissions";
import { haversineDistanceKm } from "@/lib/utils";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "urja-sandbox.json");

let memoryDb: SandboxDatabase | null = null;
let inMemoryOnly = false;

/** Mutex map per chargerId to serialize concurrent booking checks safely */
const chargerLocks = new Map<string, Promise<unknown>>();

export async function withChargerLock<T>(
  chargerId: string,
  fn: () => Promise<T>
): Promise<T> {
  const prev = chargerLocks.get(chargerId) || Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  chargerLocks.set(chargerId, prev.then(() => next));

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (chargerLocks.get(chargerId) === next) {
      chargerLocks.delete(chargerId);
    }
  }
}

export function resetSandboxDbForTests(useMemoryOnly = true): SandboxDatabase {
  inMemoryOnly = useMemoryOnly;
  memoryDb = createInitialSandboxDatabase();
  return memoryDb;
}

export function getSandboxDb(): SandboxDatabase {
  if (memoryDb) return memoryDb;

  if (!inMemoryOnly) {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, "utf8");
        memoryDb = JSON.parse(raw) as SandboxDatabase;
        return memoryDb;
      }
    } catch {
      // Corrupt or unreadable file: initialize clean database below
    }
  }

  memoryDb = createInitialSandboxDatabase();
  persistSandboxDb();
  return memoryDb;
}

export function persistSandboxDb(): void {
  if (inMemoryOnly || !memoryDb) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DATA_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(memoryDb, null, 2), "utf8");
    fs.renameSync(tmpFile, DATA_FILE);
  } catch {
    // Non-fatal in read-only serverless environments
  }
}

/**
 * Automatically expires abandoned payment holds and timed-out manual requests.
 */
export function sweepExpiredBookings(db: SandboxDatabase, nowMs = Date.now()): number {
  let expiredCount = 0;
  for (const b of db.bookings) {
    if (b.status === "pending_payment") {
      const deadline = b.paymentDeadlineAt || b.holdExpiresAt;
      if (deadline && Date.parse(deadline) <= nowMs) {
        const from = b.status;
        b.status = "expired";
        b.updatedAt = new Date(nowMs).toISOString();
        db.bookingEvents.push({
          id: makeId("bev"),
          bookingId: b.id,
          fromStatus: from,
          toStatus: "expired",
          note: "Payment deadline expired automatically; slot released.",
          createdAt: b.updatedAt,
        });
        expiredCount++;
      }
    } else if (b.status === "pending_provider") {
      if (b.requestExpiresAt && Date.parse(b.requestExpiresAt) <= nowMs) {
        const from = b.status;
        b.status = "expired";
        b.updatedAt = new Date(nowMs).toISOString();
        db.bookingEvents.push({
          id: makeId("bev"),
          bookingId: b.id,
          fromStatus: from,
          toStatus: "expired",
          note: "Provider did not respond before request expiry.",
          createdAt: b.updatedAt,
        });
        expiredCount++;
      }
    }
  }
  if (expiredCount > 0) {
    persistSandboxDb();
  }
  return expiredCount;
}

export function deriveProviderBalance(
  db: SandboxDatabase,
  providerId: string
): ProviderBalanceSummary {
  let availablePaise = 0;
  let pendingPaise = 0;
  let totalEarnedPaise = 0;
  let totalFeesPaise = 0;
  let totalPaidOutPaise = 0;

  for (const entry of db.ledgerEntries) {
    if (entry.providerId !== providerId) continue;
    if (entry.status === "available") availablePaise += entry.amountPaise;
    if (entry.status === "pending") pendingPaise += entry.amountPaise;
    if (entry.entryType === "booking_credit") totalEarnedPaise += entry.amountPaise;
    if (entry.entryType === "platform_fee_debit") totalFeesPaise += Math.abs(entry.amountPaise);
    if (entry.entryType === "payout_debit") totalPaidOutPaise += Math.abs(entry.amountPaise);
  }

  return {
    availablePaise,
    pendingPaise,
    totalEarnedPaise,
    totalFeesPaise,
    totalPaidOutPaise,
  };
}

export function computeChargerRating(
  db: SandboxDatabase,
  chargerId: string
): { ratingAverage: number | null; reviewCount: number } {
  const published = db.reviews.filter(
    (r) => r.chargerId === chargerId && r.moderationStatus === "published"
  );
  if (published.length === 0) {
    return { ratingAverage: null, reviewCount: 0 };
  }
  const sum = published.reduce((acc, r) => acc + r.rating, 0);
  return {
    ratingAverage: Math.round((sum / published.length) * 10) / 10,
    reviewCount: published.length,
  };
}

export function buildPublicChargerView(args: {
  db: SandboxDatabase;
  charger: Charger;
  viewer?: { id: string; capabilities: import("@/types/domain").UserCapability[] } | null;
  vehicle?: Vehicle | null;
  originLat?: number;
  originLng?: number;
}): PublicChargerView | null {
  const { db, charger, viewer, vehicle, originLat, originLng } = args;
  const provider = db.providers.find((p) => p.id === charger.providerId);
  const location = db.locations.find((l) => l.id === charger.locationId);
  if (!provider || !location) return null;
  const city = db.cities.find((c) => c.id === location.cityId);

  const revealExact = canViewExactLocation({
    viewer,
    providerOwnerUserId: provider.ownerUserId,
    isResidential: location.isResidential,
    locationId: location.id,
    viewerBookings: viewer
      ? db.bookings.filter((b) => b.customerId === viewer.id)
      : undefined,
  });

  const lat = revealExact ? location.exactLat : location.publicLat;
  const lng = revealExact ? location.exactLng : location.publicLng;
  const distanceKm =
    originLat !== undefined && originLng !== undefined
      ? haversineDistanceKm(originLat, originLng, lat, lng)
      : undefined;

  const { ratingAverage, reviewCount } = computeChargerRating(db, charger.id);
  const compatibility = vehicle ? evaluateCompatibility(vehicle, charger) : undefined;

  return {
    charger,
    provider: {
      id: provider.id,
      displayName: provider.displayName,
      providerType: provider.providerType,
      verificationStatus: provider.verificationStatus,
      verifiedAt: provider.verifiedAt,
      isDemo: provider.isDemo,
    },
    location: {
      id: location.id,
      cityId: location.cityId,
      cityName: city?.name || location.cityId,
      name: location.name,
      areaLabel: location.areaLabel,
      isResidential: location.isResidential,
      lat,
      lng,
      isExactLocationRevealed: revealExact,
      addressLine1: revealExact ? location.addressLine1 : undefined,
      postalCode: revealExact ? location.postalCode : undefined,
      accessInstructions: revealExact ? location.accessInstructions : undefined,
      parkingNotes: location.parkingNotes,
      amenities: location.amenities,
    },
    distanceKm,
    ratingAverage,
    reviewCount,
    compatibility,
  };
}

export function appendNotification(
  db: SandboxDatabase,
  item: Omit<NotificationItem, "id" | "createdAt" | "isRead">
): NotificationItem {
  const notification: NotificationItem = {
    ...item,
    id: makeId("ntf"),
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(notification);
  return notification;
}

export function appendAuditLog(
  db: SandboxDatabase,
  entry: Omit<AuditLog, "id" | "createdAt">
): AuditLog {
  const log: AuditLog = {
    ...entry,
    id: makeId("aud"),
    createdAt: new Date().toISOString(),
  };
  db.auditLogs.unshift(log);
  return log;
}

export function hasOverlappingBlockingBooking(
  db: SandboxDatabase,
  chargerId: string,
  startTimeIso: string,
  endTimeIso: string,
  excludeBookingId?: string
): Booking | undefined {
  const start = Date.parse(startTimeIso);
  const end = Date.parse(endTimeIso);
  return db.bookings.find((b) => {
    if (b.chargerId !== chargerId) return false;
    if (excludeBookingId && b.id === excludeBookingId) return false;
    if (!isBookingBlocking(b)) return false;
    return start < Date.parse(b.endTime) && Date.parse(b.startTime) < end;
  });
}

export function getPublicReviewsForCharger(db: SandboxDatabase, chargerId: string): Review[] {
  return db.reviews
    .filter((r) => r.chargerId === chargerId && r.moderationStatus === "published")
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
