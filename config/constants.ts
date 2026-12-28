import type {
  BookingStatus,
  ChargerType,
  ConnectorStandard,
  VehicleCategory,
  VerificationStatus,
} from "@/types/domain";

export const APP_NAME = "URJA";
export const APP_TAGLINE = "Find a charge. Share a charger. Keep moving.";

export const PLATFORM_FEE_RATE = 0.08; // 8% marketplace fee
export const GST_RATE_ON_FEE = 0.18; // 18% GST on platform service fee
export const INSTANT_HOLD_MINUTES = 15;
export const MANUAL_REQUEST_EXPIRY_HOURS = 24;
export const MANUAL_PAYMENT_DEADLINE_HOURS = 6;

export const CONNECTOR_LABELS: Record<ConnectorStandard, { label: string; short: string; current: "ac" | "dc" }> = {
  type_2: { label: "Type 2 (IEC 62196)", short: "Type 2", current: "ac" },
  ccs2: { label: "CCS2 (Combo 2)", short: "CCS2", current: "dc" },
  bharat_ac001: { label: "Bharat AC001", short: "AC001", current: "ac" },
  bharat_dc001: { label: "Bharat DC001", short: "DC001", current: "dc" },
  gbt: { label: "GB/T DC", short: "GB/T", current: "dc" },
  chademo: { label: "CHAdeMO", short: "CHAdeMO", current: "dc" },
  three_pin_15a: { label: "15A 3-Pin Socket", short: "15A", current: "ac" },
};

export const CHARGER_TYPE_LABELS: Record<ChargerType, string> = {
  ac_slow: "AC Slow (≤ 3.3 kW)",
  ac_fast: "AC Fast (7.4 – 22 kW)",
  dc_fast: "DC Fast (25 – 60 kW)",
  dc_ultra: "DC Ultra (> 60 kW)",
};

export const VEHICLE_CATEGORY_LABELS: Record<VehicleCategory, string> = {
  "2w": "Electric 2-Wheeler",
  "3w": "Electric 3-Wheeler",
  "4w_hatch": "Hatchback EV",
  "4w_sedan": "Sedan EV",
  "4w_suv": "SUV / Crossover EV",
  commercial_van: "Commercial Van",
};

export const VERIFICATION_STATUS_META: Record<
  VerificationStatus,
  { label: string; tone: "neutral" | "amber" | "blue" | "green" | "red" }
> = {
  not_submitted: { label: "Not submitted", tone: "neutral" },
  pending: { label: "Pending review", tone: "amber" },
  under_review: { label: "Under review", tone: "blue" },
  verified: { label: "Verified", tone: "green" },
  rejected: { label: "Rejected", tone: "red" },
  suspended: { label: "Suspended", tone: "red" },
};

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; tone: "neutral" | "amber" | "blue" | "green" | "red" }
> = {
  draft: { label: "Draft", tone: "neutral" },
  pending_provider: { label: "Awaiting provider", tone: "amber" },
  pending_payment: { label: "Awaiting payment", tone: "amber" },
  confirmed: { label: "Confirmed", tone: "green" },
  rejected: { label: "Declined", tone: "red" },
  failed: { label: "Failed", tone: "red" },
  expired: { label: "Expired", tone: "neutral" },
  in_progress: { label: "Charging in progress", tone: "blue" },
  completed: { label: "Completed", tone: "green" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  disputed: { label: "Disputed", tone: "red" },
};

/**
 * Validated booking state machine transitions.
 */
export const ALLOWED_BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  draft: ["pending_provider", "pending_payment", "cancelled"],
  pending_provider: ["pending_payment", "rejected", "expired", "cancelled"],
  pending_payment: ["confirmed", "failed", "expired", "cancelled"],
  confirmed: ["in_progress", "completed", "cancelled", "disputed"],
  in_progress: ["completed", "disputed"],
  completed: ["disputed"],
  rejected: [],
  failed: ["pending_payment"],
  expired: [],
  cancelled: [],
  disputed: ["completed", "cancelled"],
};

/** Blocking statuses that reserve a charger time slot and prevent overlap. */
export const BLOCKING_BOOKING_STATUSES: BookingStatus[] = [
  "pending_payment",
  "confirmed",
  "in_progress",
];

/**
 * Common EV presets to help customers populate accurate vehicle specs quickly.
 * Users can always edit any value before saving.
 */
export const VEHICLE_PRESETS: Array<{
  make: string;
  model: string;
  variant: string;
  category: VehicleCategory;
  connectors: ConnectorStandard[];
  maxAcKw: number;
  maxDcKw: number;
  batteryKwh: number;
}> = [
  {
    make: "Tata",
    model: "Nexon EV",
    variant: "Empowered+ LR",
    category: "4w_suv",
    connectors: ["type_2", "ccs2"],
    maxAcKw: 7.2,
    maxDcKw: 50,
    batteryKwh: 40.5,
  },
  {
    make: "Tata",
    model: "Tiago EV",
    variant: "XZ+ Tech Lux LR",
    category: "4w_hatch",
    connectors: ["type_2", "ccs2", "three_pin_15a"],
    maxAcKw: 7.2,
    maxDcKw: 25,
    batteryKwh: 24,
  },
  {
    make: "MG",
    model: "ZS EV",
    variant: "Exclusive Pro",
    category: "4w_suv",
    connectors: ["type_2", "ccs2"],
    maxAcKw: 7.4,
    maxDcKw: 76,
    batteryKwh: 50.3,
  },
  {
    make: "Hyundai",
    model: "IONIQ 5",
    variant: "RWD 72.6 kWh",
    category: "4w_suv",
    connectors: ["type_2", "ccs2"],
    maxAcKw: 11,
    maxDcKw: 220,
    batteryKwh: 72.6,
  },
  {
    make: "Mahindra",
    model: "XUV400",
    variant: "EL Pro",
    category: "4w_suv",
    connectors: ["type_2", "ccs2"],
    maxAcKw: 7.2,
    maxDcKw: 50,
    batteryKwh: 39.4,
  },
  {
    make: "BYD",
    model: "Atto 3",
    variant: "Superior",
    category: "4w_suv",
    connectors: ["type_2", "ccs2"],
    maxAcKw: 7,
    maxDcKw: 80,
    batteryKwh: 60.48,
  },
  {
    make: "Ather",
    model: "450X",
    variant: "3.7 kWh",
    category: "2w",
    connectors: ["three_pin_15a"],
    maxAcKw: 0.7,
    maxDcKw: 0,
    batteryKwh: 3.7,
  },
  {
    make: "Ola",
    model: "S1 Pro",
    variant: "Gen 2",
    category: "2w",
    connectors: ["three_pin_15a"],
    maxAcKw: 0.75,
    maxDcKw: 0,
    batteryKwh: 4,
  },
];

export const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
