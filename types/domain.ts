export type UserCapability =
  | "customer"
  | "private_provider"
  | "business_provider"
  | "staff"
  | "admin"
  | "support_agent";

export type VerificationStatus =
  | "not_submitted"
  | "pending"
  | "under_review"
  | "verified"
  | "rejected"
  | "suspended";

export type ProviderType = "private" | "commercial";

export type ChargerType = "ac_slow" | "ac_fast" | "dc_fast" | "dc_ultra";

export type CurrentType = "ac" | "dc";

export type ConnectorStandard =
  | "type_2"
  | "ccs2"
  | "bharat_ac001"
  | "bharat_dc001"
  | "gbt"
  | "chademo"
  | "three_pin_15a";

export type VehicleCategory =
  | "2w"
  | "3w"
  | "4w_hatch"
  | "4w_sedan"
  | "4w_suv"
  | "commercial_van";

export type BookingMode = "instant" | "manual";

export type ChargerStatus = "draft" | "active" | "paused" | "suspended";

export type BookingStatus =
  | "draft"
  | "pending_provider"
  | "pending_payment"
  | "confirmed"
  | "rejected"
  | "failed"
  | "expired"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "disputed";

export type PaymentStatus =
  | "created"
  | "pending"
  | "authorized"
  | "captured"
  | "failed"
  | "refunded"
  | "partially_refunded";

export type LedgerEntryType =
  | "booking_credit"
  | "platform_fee_debit"
  | "refund_debit"
  | "payout_debit"
  | "adjustment";

export type ReviewModerationStatus = "published" | "flagged" | "hidden";

export type DataMode = "supabase" | "sandbox";

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  avatarUrl?: string;
  preferredCityId?: string;
  capabilities: UserCapability[];
  isActive: boolean;
  isDemo?: boolean;
  onboardingCompletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface City {
  id: string;
  name: string;
  state: string;
  country: string;
  timezone: string;
  lat: number;
  lng: number;
  radiusKm: number;
  isActive: boolean;
}

export interface Provider {
  id: string;
  ownerUserId: string;
  providerType: ProviderType;
  displayName: string;
  legalName?: string;
  businessRegistrationNo?: string;
  gstNumber?: string;
  bio?: string;
  verificationStatus: VerificationStatus;
  verifiedAt?: string;
  rejectionReason?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderMember {
  id: string;
  providerId: string;
  userId: string;
  memberRole: "owner" | "manager" | "operator" | "viewer";
  invitedEmail?: string;
  status: "active" | "invited" | "removed";
  createdAt: string;
}

export interface LocationEntity {
  id: string;
  providerId: string;
  cityId: string;
  name: string;
  areaLabel: string;
  isResidential: boolean;
  /** Publicly visible rounded/jittered coordinates for residential sites */
  publicLat: number;
  publicLng: number;
  /** Exact coordinates — redacted from public API responses for residential sites */
  exactLat: number;
  exactLng: number;
  /** Exact street address — redacted until authorised booking stage */
  addressLine1: string;
  addressLine2?: string;
  postalCode: string;
  accessInstructions?: string;
  parkingNotes?: string;
  amenities: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Charger {
  id: string;
  providerId: string;
  locationId: string;
  name: string;
  description: string;
  chargerType: ChargerType;
  connectorStandard: ConnectorStandard;
  currentType: CurrentType;
  maxPowerKw: number;
  voltageV: number;
  phases: 1 | 3;
  supportedCategories: VehicleCategory[];
  pricePerKwhPaise: number;
  pricePerHourPaise: number;
  pricingModel: "per_kwh" | "per_hour";
  bookingMode: BookingMode;
  status: ChargerStatus;
  minSlotMinutes: number;
  maxSlotMinutes: number;
  cableProvided: boolean;
  weatherProtected: boolean;
  safetyEquipmentNote?: string;
  photos: string[];
  isDemo?: boolean;
  metadata: Record<string, string | number | boolean | null>;
  createdAt: string;
  updatedAt: string;
}

export interface AvailabilityRule {
  id: string;
  chargerId: string;
  /** 0 = Sunday, 6 = Saturday */
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  isAvailable: boolean;
}

export interface AvailabilityException {
  id: string;
  chargerId: string;
  date: string; // YYYY-MM-DD
  isBlocked: boolean;
  reason?: string;
  startMinute?: number;
  endMinute?: number;
}

export interface Vehicle {
  id: string;
  userId: string;
  make: string;
  model: string;
  variant?: string;
  year: number;
  category: VehicleCategory;
  connectors: ConnectorStandard[];
  maxAcKw: number;
  maxDcKw: number;
  batteryKwh: number;
  registrationLabel?: string;
  isPrimary: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CompatibilityResult {
  compatible: boolean;
  status: "compatible" | "compatible_limited" | "incompatible";
  effectivePowerKw: number;
  reasons: string[];
  warnings: string[];
}

export interface BookingPricing {
  pricingModel: "per_kwh" | "per_hour";
  durationMinutes: number;
  estimatedKwh: number;
  unitRatePaise: number;
  baseAmountPaise: number;
  platformFeePaise: number;
  gstPaise: number;
  totalAmountPaise: number;
  providerNetPaise: number;
}

export interface Booking {
  id: string;
  referenceCode: string;
  customerId: string;
  providerId: string;
  chargerId: string;
  locationId: string;
  vehicleId: string;
  bookingMode: BookingMode;
  status: BookingStatus;
  startTime: string; // UTC ISO
  endTime: string; // UTC ISO
  pricing: BookingPricing;
  holdExpiresAt?: string;
  requestExpiresAt?: string;
  paymentDeadlineAt?: string;
  notes?: string;
  cancellationReason?: string;
  disputeReason?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BookingEvent {
  id: string;
  bookingId: string;
  actorUserId?: string;
  fromStatus?: BookingStatus;
  toStatus: BookingStatus;
  note: string;
  createdAt: string;
}

export interface ChargingSession {
  id: string;
  bookingId: string;
  chargerId: string;
  startedAt?: string;
  endedAt?: string;
  meterStartKwh?: number | null;
  meterEndKwh?: number | null;
  energyDeliveredKwh?: number | null;
  verificationSource: "provider_confirmed" | "admin_validated" | "ocpp_hardware";
  confirmedByUserId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  bookingId: string;
  customerId: string;
  providerId: string;
  gateway: "sandbox" | "razorpay" | "stripe";
  gatewayOrderId: string;
  gatewayPaymentId?: string;
  mode: "sandbox" | "live";
  amountPaise: number;
  platformFeePaise: number;
  currency: "INR";
  status: PaymentStatus;
  failureReason?: string;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentEvent {
  id: string;
  paymentId?: string;
  gateway: string;
  webhookEventId: string;
  eventType: string;
  signatureVerified: boolean;
  payloadSummary: string;
  processedAt: string;
}

export interface Refund {
  id: string;
  paymentId: string;
  bookingId: string;
  amountPaise: number;
  reason: string;
  status: "pending" | "processed" | "failed";
  createdAt: string;
}

export interface LedgerEntry {
  id: string;
  providerId: string;
  bookingId?: string;
  paymentId?: string;
  entryType: LedgerEntryType;
  /** Signed integer in paise: positive credits provider, negative debits provider */
  amountPaise: number;
  description: string;
  status: "pending" | "available" | "settled";
  createdAt: string;
}

export interface Payout {
  id: string;
  providerId: string;
  amountPaise: number;
  status: "requested" | "processing" | "paid" | "failed";
  referenceNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VerificationRecord {
  id: string;
  providerId: string;
  submittedByUserId: string;
  providerType: ProviderType;
  status: VerificationStatus;
  documentRefs: Array<{
    kind: string;
    label: string;
    fileRef: string;
  }>;
  safetyDeclarationAccepted: boolean;
  notes?: string;
  reviewedByUserId?: string;
  reviewNote?: string;
  submittedAt: string;
  reviewedAt?: string;
}

export interface Review {
  id: string;
  bookingId: string;
  chargerId: string;
  providerId: string;
  customerId: string;
  customerName: string;
  rating: number;
  comment: string;
  moderationStatus: ReviewModerationStatus;
  reportCount: number;
  response?: {
    providerId: string;
    body: string;
    createdAt: string;
  };
  isDemo?: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type:
    | "booking_requested"
    | "booking_accepted"
    | "booking_declined"
    | "payment_successful"
    | "payment_failed"
    | "booking_confirmed"
    | "booking_cancelled"
    | "booking_reminder"
    | "review_received"
    | "verification_updated"
    | "support_ticket";
  title: string;
  body: string;
  href?: string;
  isRead: boolean;
  channel: "in_app" | "email";
  deliveryStatus: "delivered" | "queued" | "skipped" | "failed";
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  bookingId?: string;
  subject: string;
  message: string;
  status: "open" | "in_progress" | "resolved";
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorUserId?: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PublicChargerView {
  charger: Charger;
  provider: Pick<
    Provider,
    "id" | "displayName" | "providerType" | "verificationStatus" | "verifiedAt" | "isDemo"
  >;
  location: {
    id: string;
    cityId: string;
    cityName: string;
    name: string;
    areaLabel: string;
    isResidential: boolean;
    lat: number;
    lng: number;
    isExactLocationRevealed: boolean;
    addressLine1?: string;
    postalCode?: string;
    accessInstructions?: string;
    parkingNotes?: string;
    amenities: string[];
  };
  distanceKm?: number;
  ratingAverage: number | null;
  reviewCount: number;
  compatibility?: CompatibilityResult;
}

export interface ProviderBalanceSummary {
  availablePaise: number;
  pendingPaise: number;
  totalEarnedPaise: number;
  totalFeesPaise: number;
  totalPaidOutPaise: number;
}
