import crypto from "crypto";
import { maskResidentialCoords } from "@/lib/utils";
import type {
  AuditLog,
  AvailabilityException,
  AvailabilityRule,
  Booking,
  BookingEvent,
  Charger,
  ChargingSession,
  City,
  LedgerEntry,
  LocationEntity,
  NotificationItem,
  Payment,
  PaymentEvent,
  Payout,
  Profile,
  Provider,
  ProviderMember,
  Refund,
  Review,
  SupportTicket,
  Vehicle,
  VerificationRecord,
} from "@/types/domain";

export interface SandboxPasswordRecord {
  userId: string;
  salt: string;
  hash: string;
}

export interface SandboxDatabase {
  cities: City[];
  profiles: Profile[];
  passwords: SandboxPasswordRecord[];
  providers: Provider[];
  providerMembers: ProviderMember[];
  locations: LocationEntity[];
  chargers: Charger[];
  availabilityRules: AvailabilityRule[];
  availabilityExceptions: AvailabilityException[];
  vehicles: Vehicle[];
  savedChargers: Array<{ userId: string; chargerId: string; createdAt: string }>;
  bookings: Booking[];
  bookingEvents: BookingEvent[];
  chargingSessions: ChargingSession[];
  payments: Payment[];
  paymentEvents: PaymentEvent[];
  refunds: Refund[];
  ledgerEntries: LedgerEntry[];
  payouts: Payout[];
  verificationRecords: VerificationRecord[];
  reviews: Review[];
  notifications: NotificationItem[];
  supportTickets: SupportTicket[];
  auditLogs: AuditLog[];
}

export function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, hash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  const a = Buffer.from(derived, "hex");
  const b = Buffer.from(hash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function makeDailyRules(chargerId: string, startMinute: number, endMinute: number): AvailabilityRule[] {
  return [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    id: `ar_${chargerId}_${dayOfWeek}`,
    chargerId,
    dayOfWeek,
    startMinute,
    endMinute,
    isAvailable: true,
  }));
}

export function createInitialSandboxDatabase(): SandboxDatabase {
  const now = new Date("2026-12-20T08:00:00.000Z").toISOString();

  const cities: City[] = [
    {
      id: "bengaluru",
      name: "Bengaluru",
      state: "Karnataka",
      country: "IN",
      timezone: "Asia/Kolkata",
      lat: 12.9716,
      lng: 77.5946,
      radiusKm: 40,
      isActive: true,
    },
    {
      id: "mumbai",
      name: "Mumbai",
      state: "Maharashtra",
      country: "IN",
      timezone: "Asia/Kolkata",
      lat: 19.076,
      lng: 72.8777,
      radiusKm: 35,
      isActive: true,
    },
    {
      id: "delhi-ncr",
      name: "Delhi NCR",
      state: "Delhi",
      country: "IN",
      timezone: "Asia/Kolkata",
      lat: 28.6139,
      lng: 77.209,
      radiusKm: 45,
      isActive: true,
    },
    {
      id: "pune",
      name: "Pune",
      state: "Maharashtra",
      country: "IN",
      timezone: "Asia/Kolkata",
      lat: 18.5204,
      lng: 73.8567,
      radiusKm: 30,
      isActive: true,
    },
    {
      id: "hyderabad",
      name: "Hyderabad",
      state: "Telangana",
      country: "IN",
      timezone: "Asia/Kolkata",
      lat: 17.385,
      lng: 78.4867,
      radiusKm: 35,
      isActive: false,
    },
    {
      id: "chennai",
      name: "Chennai",
      state: "Tamil Nadu",
      country: "IN",
      timezone: "Asia/Kolkata",
      lat: 13.0827,
      lng: 80.2707,
      radiusKm: 30,
      isActive: false,
    },
  ];

  // Clearly labeled local sandbox preview accounts (NOT real user data).
  // All use deterministic dev password: "urja-demo-password"
  const demoPass = hashPassword("urja-demo-password", "urja_sandbox_salt_v1");

  const profiles: Profile[] = [
    {
      id: "usr_demo_customer",
      email: "driver@sandbox.urja.local",
      fullName: "Demo EV Driver",
      preferredCityId: "bengaluru",
      capabilities: ["customer"],
      isActive: true,
      isDemo: true,
      onboardingCompletedAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "usr_demo_private",
      email: "host@sandbox.urja.local",
      fullName: "Demo Private Host",
      preferredCityId: "bengaluru",
      capabilities: ["customer", "private_provider"],
      isActive: true,
      isDemo: true,
      onboardingCompletedAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "usr_demo_commercial",
      email: "operator@sandbox.urja.local",
      fullName: "Demo Commercial Operator",
      preferredCityId: "bengaluru",
      capabilities: ["customer", "business_provider"],
      isActive: true,
      isDemo: true,
      onboardingCompletedAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "usr_demo_admin",
      email: "admin@sandbox.urja.local",
      fullName: "Demo URJA Admin",
      preferredCityId: "bengaluru",
      capabilities: ["customer", "admin", "staff"],
      isActive: true,
      isDemo: true,
      onboardingCompletedAt: now,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const passwords: SandboxPasswordRecord[] = profiles.map((p) => ({
    userId: p.id,
    salt: demoPass.salt,
    hash: demoPass.hash,
  }));

  const providers: Provider[] = [
    {
      id: "prv_demo_comm_blr",
      ownerUserId: "usr_demo_commercial",
      providerType: "commercial",
      displayName: "VoltGrid Hub (Demo)",
      legalName: "VoltGrid Demo Mobility Pvt Ltd",
      businessRegistrationNo: "DEMO-CIN-00001",
      bio: "Preview commercial multi-bay station used to demonstrate instant booking, location/bay hierarchy, and DC fast charging specs.",
      verificationStatus: "verified",
      verifiedAt: now,
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "prv_demo_priv_blr",
      ownerUserId: "usr_demo_private",
      providerType: "private",
      displayName: "Indiranagar Driveway Host (Demo)",
      bio: "Preview residential Type 2 wallbox listing demonstrating approximate public location masking and manual approval flow.",
      verificationStatus: "pending",
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "prv_demo_comm_mum",
      ownerUserId: "usr_demo_commercial",
      providerType: "commercial",
      displayName: "HarbourCharge Station (Demo)",
      legalName: "VoltGrid Demo Mobility Pvt Ltd",
      businessRegistrationNo: "DEMO-CIN-00001",
      bio: "Preview commercial station in Mumbai demonstrating cross-city discovery.",
      verificationStatus: "under_review",
      isDemo: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const providerMembers: ProviderMember[] = [
    {
      id: "pm_1",
      providerId: "prv_demo_comm_blr",
      userId: "usr_demo_commercial",
      memberRole: "owner",
      status: "active",
      createdAt: now,
    },
    {
      id: "pm_2",
      providerId: "prv_demo_priv_blr",
      userId: "usr_demo_private",
      memberRole: "owner",
      status: "active",
      createdAt: now,
    },
  ];

  const indiranagarMasked = maskResidentialCoords(12.9784, 77.6408, "loc_demo_indiranagar");
  const koramangalaMasked = maskResidentialCoords(12.9352, 77.6245, "loc_demo_koramangala");
  const banerMasked = maskResidentialCoords(18.559, 73.7868, "loc_demo_pune_priv");

  const locations: LocationEntity[] = [
    {
      id: "loc_demo_mgroad",
      providerId: "prv_demo_comm_blr",
      cityId: "bengaluru",
      name: "VoltGrid Hub — MG Road Plaza (Demo)",
      areaLabel: "MG Road, Central Bengaluru",
      isResidential: false,
      publicLat: 12.9756,
      publicLng: 77.6066,
      exactLat: 12.9756,
      exactLng: 77.6066,
      addressLine1: "Level B1, Demo Mobility Plaza, MG Road",
      postalCode: "560001",
      accessInstructions: "Enter through Gate 2 ramp and follow EV signs to Bays 1–3.",
      parkingNotes: "Dedicated EV bays; 15 min grace after session completion.",
      amenities: ["Covered parking", "Restroom", "Cafe nearby", "24/7 lighting"],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "loc_demo_whitefield",
      providerId: "prv_demo_comm_blr",
      cityId: "bengaluru",
      name: "VoltGrid Hub — Whitefield Park (Demo)",
      areaLabel: "Whitefield, East Bengaluru",
      isResidential: false,
      publicLat: 12.9698,
      publicLng: 77.7499,
      exactLat: 12.9698,
      exactLng: 77.7499,
      addressLine1: "North Surface Lot, Demo Tech Park, Whitefield",
      postalCode: "560066",
      accessInstructions: "Scan booking reference at security desk.",
      parkingNotes: "Pull-through bays suitable for SUVs and vans.",
      amenities: ["Security", "Waiting lounge", "Wi-Fi"],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "loc_demo_indiranagar",
      providerId: "prv_demo_priv_blr",
      cityId: "bengaluru",
      name: "Private Covered Bay — Indiranagar (Demo)",
      areaLabel: "Indiranagar 100ft Rd Area",
      isResidential: true,
      publicLat: indiranagarMasked.publicLat,
      publicLng: indiranagarMasked.publicLng,
      exactLat: 12.9784,
      exactLng: 77.6408,
      addressLine1: "Plot 14B, Private Lane (Demo Residential Address)",
      postalCode: "560038",
      accessInstructions: "Ring intercom #2 after booking confirmation for gate code.",
      parkingNotes: "Fits compact hatches, sedans, and mid-size SUVs.",
      amenities: ["Covered bay", "Dedicated MCB/RCCB"],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "loc_demo_koramangala",
      providerId: "prv_demo_priv_blr",
      cityId: "bengaluru",
      name: "Private 15A Bay — Koramangala (Demo)",
      areaLabel: "Koramangala 4th Block Area",
      isResidential: true,
      publicLat: koramangalaMasked.publicLat,
      publicLng: koramangalaMasked.publicLng,
      exactLat: 12.9352,
      exactLng: 77.6245,
      addressLine1: "House 88, 12th Main (Demo Residential Address)",
      postalCode: "560034",
      accessInstructions: "Exact gate instructions unlock once booking is confirmed.",
      parkingNotes: "Ideal for electric 2-wheelers and slow overnight AC top-ups.",
      amenities: ["Weather-protected", "CCTVs"],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "loc_demo_bkc",
      providerId: "prv_demo_comm_mum",
      cityId: "mumbai",
      name: "HarbourCharge — BKC West (Demo)",
      areaLabel: "Bandra Kurla Complex, Mumbai",
      isResidential: false,
      publicLat: 19.0653,
      publicLng: 72.8681,
      exactLat: 19.0653,
      exactLng: 72.8681,
      addressLine1: "Block G Demo Parking Structure, BKC",
      postalCode: "400051",
      accessInstructions: "Level 1 South Wing, dedicated EV lanes.",
      parkingNotes: "Commercial hub parking fee waived for active charging window.",
      amenities: ["Covered parking", "Restroom", "Cafe nearby"],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "loc_demo_delhi",
      providerId: "prv_demo_comm_blr",
      cityId: "delhi-ncr",
      name: "VoltGrid Hub — CyberCity Edge (Demo)",
      areaLabel: "Gurugram DLF Phase 2",
      isResidential: false,
      publicLat: 28.4949,
      publicLng: 77.0895,
      exactLat: 28.4949,
      exactLng: 77.0895,
      addressLine1: "East Plaza EV Bay, Demo Avenue, Gurugram",
      postalCode: "122002",
      accessInstructions: "Use east barrier entrance.",
      parkingNotes: "High-ceiling bays with easy turning radius.",
      amenities: ["24/7 lighting", "Restroom", "Security"],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "loc_demo_pune_priv",
      providerId: "prv_demo_priv_blr",
      cityId: "pune",
      name: "Private Wallbox — Baner (Demo)",
      areaLabel: "Baner High Street Area",
      isResidential: true,
      publicLat: banerMasked.publicLat,
      publicLng: banerMasked.publicLng,
      exactLat: 18.559,
      exactLng: 73.7868,
      addressLine1: "Villa 9, Demo Residency, Baner",
      postalCode: "411045",
      accessInstructions: "Provided post-confirmation.",
      parkingNotes: "Single private bay for hatchback/sedan/SUV.",
      amenities: ["Covered bay", "Dedicated meter"],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const chargers: Charger[] = [
    {
      id: "chg_demo_ccs_01",
      providerId: "prv_demo_comm_blr",
      locationId: "loc_demo_mgroad",
      name: "Bay 1 — 60 kW CCS2 DC Fast (Demo)",
      description:
        "Dual-checked commercial DC fast charging bay with tethered CCS2 gun. Demo listing showcasing instant booking and real-time compatibility checks.",
      chargerType: "dc_fast",
      connectorStandard: "ccs2",
      currentType: "dc",
      maxPowerKw: 60,
      voltageV: 500,
      phases: 3,
      supportedCategories: ["4w_hatch", "4w_sedan", "4w_suv", "commercial_van"],
      pricePerKwhPaise: 2100, // ₹21/kWh
      pricePerHourPaise: 0,
      pricingModel: "per_kwh",
      bookingMode: "instant",
      status: "active",
      minSlotMinutes: 30,
      maxSlotMinutes: 180,
      cableProvided: true,
      weatherProtected: true,
      safetyEquipmentNote: "Emergency stop switch and surge protection declared by demo operator.",
      photos: [],
      isDemo: true,
      metadata: { demoNotice: "Preview catalog entry — not a live physical station." },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "chg_demo_t2_02",
      providerId: "prv_demo_comm_blr",
      locationId: "loc_demo_mgroad",
      name: "Bay 2 — 22 kW Type 2 AC Fast (Demo)",
      description:
        "Three-phase AC fast bay ideal for workplace top-ups and vehicles equipped with 7.4–22 kW onboard AC chargers.",
      chargerType: "ac_fast",
      connectorStandard: "type_2",
      currentType: "ac",
      maxPowerKw: 22,
      voltageV: 415,
      phases: 3,
      supportedCategories: ["4w_hatch", "4w_sedan", "4w_suv", "commercial_van"],
      pricePerKwhPaise: 1650,
      pricePerHourPaise: 0,
      pricingModel: "per_kwh",
      bookingMode: "instant",
      status: "active",
      minSlotMinutes: 30,
      maxSlotMinutes: 360,
      cableProvided: true,
      weatherProtected: true,
      safetyEquipmentNote: "Type B RCD protection.",
      photos: [],
      isDemo: true,
      metadata: { demoNotice: "Preview catalog entry." },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "chg_demo_ccs_03",
      providerId: "prv_demo_comm_blr",
      locationId: "loc_demo_whitefield",
      name: "North Bay — 120 kW CCS2 DC Ultra (Demo)",
      description:
        "High-power DC corridor bay suitable for long-range EVs supporting 80–120+ kW DC input.",
      chargerType: "dc_ultra",
      connectorStandard: "ccs2",
      currentType: "dc",
      maxPowerKw: 120,
      voltageV: 800,
      phases: 3,
      supportedCategories: ["4w_sedan", "4w_suv", "commercial_van"],
      pricePerKwhPaise: 2450,
      pricePerHourPaise: 0,
      pricingModel: "per_kwh",
      bookingMode: "instant",
      status: "active",
      minSlotMinutes: 30,
      maxSlotMinutes: 120,
      cableProvided: true,
      weatherProtected: true,
      safetyEquipmentNote: "Liquid-cooled cable monitoring.",
      photos: [],
      isDemo: true,
      metadata: { demoNotice: "Preview catalog entry." },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "chg_demo_priv_t2_04",
      providerId: "prv_demo_priv_blr",
      locationId: "loc_demo_indiranagar",
      name: "7.4 kW Type 2 Home Wallbox (Demo)",
      description:
        "Shared residential AC wallbox inside a gated covered driveway. Exact address stays hidden until the booking is confirmed.",
      chargerType: "ac_fast",
      connectorStandard: "type_2",
      currentType: "ac",
      maxPowerKw: 7.4,
      voltageV: 230,
      phases: 1,
      supportedCategories: ["4w_hatch", "4w_sedan", "4w_suv"],
      pricePerKwhPaise: 1400,
      pricePerHourPaise: 0,
      pricingModel: "per_kwh",
      bookingMode: "manual",
      status: "active",
      minSlotMinutes: 60,
      maxSlotMinutes: 480,
      cableProvided: true,
      weatherProtected: true,
      safetyEquipmentNote: "Dedicated 32A MCB & RCBO (pending platform review).",
      photos: [],
      isDemo: true,
      metadata: { demoNotice: "Preview private listing — verification pending." },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "chg_demo_priv_15a_05",
      providerId: "prv_demo_priv_blr",
      locationId: "loc_demo_koramangala",
      name: "3.3 kW 15A Covered Socket (Demo)",
      description:
        "Weather-protected 15A socket suited for electric 2-wheelers and slow AC top-ups.",
      chargerType: "ac_slow",
      connectorStandard: "three_pin_15a",
      currentType: "ac",
      maxPowerKw: 3.3,
      voltageV: 230,
      phases: 1,
      supportedCategories: ["2w", "3w", "4w_hatch"],
      pricePerKwhPaise: 0,
      pricePerHourPaise: 4500, // ₹45/hr
      pricingModel: "per_hour",
      bookingMode: "instant",
      status: "active",
      minSlotMinutes: 60,
      maxSlotMinutes: 480,
      cableProvided: false,
      weatherProtected: true,
      safetyEquipmentNote: "Dedicated earthed 15A line; bring your portable EVSE cable.",
      photos: [],
      isDemo: true,
      metadata: { demoNotice: "Preview 15A listing." },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "chg_demo_mum_06",
      providerId: "prv_demo_comm_mum",
      locationId: "loc_demo_bkc",
      name: "BKC Bay A — 50 kW CCS2 DC (Demo)",
      description:
        "Preview commercial bay in Mumbai. Demonstrates verification badge staying hidden while status is 'under_review'.",
      chargerType: "dc_fast",
      connectorStandard: "ccs2",
      currentType: "dc",
      maxPowerKw: 50,
      voltageV: 500,
      phases: 3,
      supportedCategories: ["4w_hatch", "4w_sedan", "4w_suv"],
      pricePerKwhPaise: 2200,
      pricePerHourPaise: 0,
      pricingModel: "per_kwh",
      bookingMode: "instant",
      status: "active",
      minSlotMinutes: 30,
      maxSlotMinutes: 180,
      cableProvided: true,
      weatherProtected: true,
      photos: [],
      isDemo: true,
      metadata: { demoNotice: "Preview listing under review." },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "chg_demo_del_07",
      providerId: "prv_demo_comm_blr",
      locationId: "loc_demo_delhi",
      name: "CyberCity Bay 1 — 60 kW CCS2 (Demo)",
      description: "Preview commercial fast charger serving Gurugram & South Delhi corridor.",
      chargerType: "dc_fast",
      connectorStandard: "ccs2",
      currentType: "dc",
      maxPowerKw: 60,
      voltageV: 500,
      phases: 3,
      supportedCategories: ["4w_hatch", "4w_sedan", "4w_suv", "commercial_van"],
      pricePerKwhPaise: 1950,
      pricePerHourPaise: 0,
      pricingModel: "per_kwh",
      bookingMode: "instant",
      status: "active",
      minSlotMinutes: 30,
      maxSlotMinutes: 180,
      cableProvided: true,
      weatherProtected: true,
      photos: [],
      isDemo: true,
      metadata: { demoNotice: "Preview catalog entry." },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "chg_demo_pune_08",
      providerId: "prv_demo_priv_blr",
      locationId: "loc_demo_pune_priv",
      name: "Baner 11 kW Type 2 AC (Demo)",
      description:
        "Preview private 3-phase AC wallbox in Pune with manual booking confirmation.",
      chargerType: "ac_fast",
      connectorStandard: "type_2",
      currentType: "ac",
      maxPowerKw: 11,
      voltageV: 415,
      phases: 3,
      supportedCategories: ["4w_hatch", "4w_sedan", "4w_suv"],
      pricePerKwhPaise: 1500,
      pricePerHourPaise: 0,
      pricingModel: "per_kwh",
      bookingMode: "manual",
      status: "active",
      minSlotMinutes: 60,
      maxSlotMinutes: 360,
      cableProvided: true,
      weatherProtected: true,
      photos: [],
      isDemo: true,
      metadata: { demoNotice: "Preview catalog entry." },
      createdAt: now,
      updatedAt: now,
    },
  ];

  const availabilityRules: AvailabilityRule[] = [
    ...makeDailyRules("chg_demo_ccs_01", 360, 1380), // 06:00–23:00
    ...makeDailyRules("chg_demo_t2_02", 360, 1380),
    ...makeDailyRules("chg_demo_ccs_03", 0, 1440), // 24h
    ...makeDailyRules("chg_demo_priv_t2_04", 480, 1320), // 08:00–22:00
    ...makeDailyRules("chg_demo_priv_15a_05", 420, 1380), // 07:00–23:00
    ...makeDailyRules("chg_demo_mum_06", 360, 1380),
    ...makeDailyRules("chg_demo_del_07", 0, 1440),
    ...makeDailyRules("chg_demo_pune_08", 480, 1320),
  ];

  const vehicles: Vehicle[] = [
    {
      id: "veh_demo_nexon",
      userId: "usr_demo_customer",
      make: "Tata",
      model: "Nexon EV",
      variant: "Empowered+ LR",
      year: 2025,
      category: "4w_suv",
      connectors: ["type_2", "ccs2"],
      maxAcKw: 7.2,
      maxDcKw: 50,
      batteryKwh: 40.5,
      registrationLabel: "KA-01-EV-DEMO",
      isPrimary: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const verificationRecords: VerificationRecord[] = [
    {
      id: "ver_demo_1",
      providerId: "prv_demo_comm_blr",
      submittedByUserId: "usr_demo_commercial",
      providerType: "commercial",
      status: "verified",
      documentRefs: [
        { kind: "business_reg", label: "Demo Incorporation Certificate", fileRef: "demo/voltgrid-cin.pdf" },
        { kind: "electrical_safety", label: "Demo Electrical Inspection Sheet", fileRef: "demo/voltgrid-cea.pdf" },
      ],
      safetyDeclarationAccepted: true,
      notes: "Sample approved verification package in sandbox mode.",
      reviewedByUserId: "usr_demo_admin",
      reviewNote: "Approved for sandbox demonstration.",
      submittedAt: now,
      reviewedAt: now,
    },
    {
      id: "ver_demo_2",
      providerId: "prv_demo_priv_blr",
      submittedByUserId: "usr_demo_private",
      providerType: "private",
      status: "pending",
      documentRefs: [
        { kind: "equipment_photo", label: "Wallbox & MCB Panel Photo (Demo)", fileRef: "demo/indiranagar-mcb.jpg" },
      ],
      safetyDeclarationAccepted: true,
      notes: "Awaiting admin review in sandbox verification queue.",
      submittedAt: now,
    },
    {
      id: "ver_demo_3",
      providerId: "prv_demo_comm_mum",
      submittedByUserId: "usr_demo_commercial",
      providerType: "commercial",
      status: "under_review",
      documentRefs: [
        { kind: "site_permit", label: "BKC Parking EV Permit (Demo)", fileRef: "demo/bkc-permit.pdf" },
      ],
      safetyDeclarationAccepted: true,
      notes: "Currently under review; verified badge intentionally hidden.",
      submittedAt: now,
    },
  ];

  // Zero fabricated customer testimonials or fake reviews seeded by default.
  const reviews: Review[] = [];

  const notifications: NotificationItem[] = [
    {
      id: "ntf_demo_welcome",
      userId: "usr_demo_customer",
      type: "booking_reminder",
      title: "Sandbox mode active",
      body: "You are exploring URJA with clearly labeled preview data. Live payments are disabled.",
      href: "/app/explore",
      isRead: false,
      channel: "in_app",
      deliveryStatus: "delivered",
      createdAt: now,
    },
  ];

  return {
    cities,
    profiles,
    passwords,
    providers,
    providerMembers,
    locations,
    chargers,
    availabilityRules,
    availabilityExceptions: [],
    vehicles,
    savedChargers: [],
    bookings: [],
    bookingEvents: [],
    chargingSessions: [],
    payments: [],
    paymentEvents: [],
    refunds: [],
    ledgerEntries: [],
    payouts: [],
    verificationRecords,
    reviews,
    notifications,
    supportTickets: [],
    auditLogs: [
      {
        id: "aud_init",
        actorUserId: "usr_demo_admin",
        actorRole: "admin",
        action: "sandbox.initialized",
        entityType: "system",
        entityId: "urja_sandbox",
        metadata: { paymentsMode: "sandbox", demoReviewsSeeded: 0 },
        createdAt: now,
      },
    ],
  };
}
