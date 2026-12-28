import {
  ALLOWED_BOOKING_TRANSITIONS,
  BLOCKING_BOOKING_STATUSES,
  INSTANT_HOLD_MINUTES,
  MANUAL_PAYMENT_DEADLINE_HOURS,
  MANUAL_REQUEST_EXPIRY_HOURS,
} from "@/config/constants";
import type { AvailabilityException, AvailabilityRule, Booking, BookingStatus } from "@/types/domain";

export function assertValidBookingTransition(
  from: BookingStatus,
  to: BookingStatus
): void {
  const allowed = ALLOWED_BOOKING_TRANSITIONS[from] || [];
  if (!allowed.includes(to)) {
    throw new Error(`Invalid booking transition from '${from}' to '${to}'.`);
  }
}

export function slotsOverlap(
  aStartIso: string,
  aEndIso: string,
  bStartIso: string,
  bEndIso: string
): boolean {
  const aStart = Date.parse(aStartIso);
  const aEnd = Date.parse(aEndIso);
  const bStart = Date.parse(bStartIso);
  const bEnd = Date.parse(bEndIso);
  return aStart < bEnd && bStart < aEnd;
}

export function isBookingBlocking(booking: Booking, nowMs = Date.now()): boolean {
  if (!BLOCKING_BOOKING_STATUSES.includes(booking.status)) return false;

  // Treat expired payment holds as non-blocking immediately
  if (booking.status === "pending_payment") {
    const deadline = booking.paymentDeadlineAt || booking.holdExpiresAt;
    if (deadline && Date.parse(deadline) <= nowMs) {
      return false;
    }
  }
  return true;
}

export function computeHoldExpiryIso(nowMs = Date.now()): string {
  return new Date(nowMs + INSTANT_HOLD_MINUTES * 60 * 1000).toISOString();
}

export function computeManualRequestExpiryIso(nowMs = Date.now()): string {
  return new Date(nowMs + MANUAL_REQUEST_EXPIRY_HOURS * 3600 * 1000).toISOString();
}

export function computePaymentDeadlineIso(nowMs = Date.now()): string {
  return new Date(nowMs + MANUAL_PAYMENT_DEADLINE_HOURS * 3600 * 1000).toISOString();
}

/**
 * Checks whether a requested UTC slot falls inside the charger's local (IST)
 * weekly availability rules and does not intersect a blocked exception date.
 */
export function isSlotWithinAvailability(args: {
  startTimeIso: string;
  endTimeIso: string;
  rules: AvailabilityRule[];
  exceptions: AvailabilityException[];
  timeZoneOffsetMinutes?: number; // Default IST +330
}): { ok: boolean; reason?: string } {
  const offsetMin = args.timeZoneOffsetMinutes ?? 330;
  const startMs = Date.parse(args.startTimeIso);
  const endMs = Date.parse(args.endTimeIso);

  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return { ok: false, reason: "Invalid booking start or end time." };
  }

  // Convert to local pseudo-UTC date for weekday/minute inspection
  const localStart = new Date(startMs + offsetMin * 60_000);
  const localEnd = new Date(endMs + offsetMin * 60_000);

  const dateStr = localStart.toISOString().slice(0, 10);
  const endDateStr = localEnd.toISOString().slice(0, 10);
  if (dateStr !== endDateStr) {
    return { ok: false, reason: "MVP bookings must start and finish within the same calendar day." };
  }

  const dayOfWeek = localStart.getUTCDay();
  const startMinute = localStart.getUTCHours() * 60 + localStart.getUTCMinutes();
  const endMinute = localEnd.getUTCHours() * 60 + localEnd.getUTCMinutes();

  // Check exceptions first
  const matchingException = args.exceptions.find((ex) => ex.date === dateStr && ex.isBlocked);
  if (matchingException) {
    if (
      matchingException.startMinute === undefined ||
      matchingException.endMinute === undefined
    ) {
      return {
        ok: false,
        reason: matchingException.reason || "Charger is blocked on this date.",
      };
    }
    if (startMinute < matchingException.endMinute && matchingException.startMinute < endMinute) {
      return {
        ok: false,
        reason: matchingException.reason || "Charger is blocked during this window.",
      };
    }
  }

  // If no rules configured at all, deny by default until provider sets availability
  if (args.rules.length === 0) {
    return { ok: false, reason: "Provider has not configured availability windows yet." };
  }

  const dayRules = args.rules.filter((r) => r.dayOfWeek === dayOfWeek && r.isAvailable);
  const covered = dayRules.some(
    (r) => startMinute >= r.startMinute && endMinute <= r.endMinute
  );

  if (!covered) {
    return { ok: false, reason: "Requested slot falls outside the charger's available hours." };
  }

  return { ok: true };
}
