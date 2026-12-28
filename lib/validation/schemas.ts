import { z } from "zod";

export const connectorStandardSchema = z.enum([
  "type_2",
  "ccs2",
  "bharat_ac001",
  "bharat_dc001",
  "gbt",
  "chademo",
  "three_pin_15a",
]);

export const vehicleCategorySchema = z.enum([
  "2w",
  "3w",
  "4w_hatch",
  "4w_sedan",
  "4w_suv",
  "commercial_van",
]);

export const chargerTypeSchema = z.enum([
  "ac_slow",
  "ac_fast",
  "dc_fast",
  "dc_ultra",
]);

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name").max(100),
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  phone: z.string().trim().max(20).optional(),
  preferredCityId: z.string().trim().optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

export const onboardingSchema = z.object({
  mode: z.enum(["customer", "private_provider", "business_provider"]),
  displayName: z.string().trim().min(2).max(120).optional(),
  legalName: z.string().trim().max(150).optional(),
  businessRegistrationNo: z.string().trim().max(60).optional(),
  gstNumber: z.string().trim().max(30).optional(),
  bio: z.string().trim().max(500).optional(),
  preferredCityId: z.string().trim().optional(),
});

export const vehicleCreateSchema = z.object({
  make: z.string().trim().min(1).max(60),
  model: z.string().trim().min(1).max(80),
  variant: z.string().trim().max(80).optional(),
  year: z.number().int().min(2015).max(2030),
  category: vehicleCategorySchema,
  connectors: z.array(connectorStandardSchema).min(1, "Select at least one connector"),
  maxAcKw: z.number().min(0).max(50),
  maxDcKw: z.number().min(0).max(400),
  batteryKwh: z.number().min(0.5).max(300),
  registrationLabel: z.string().trim().max(24).optional(),
  isPrimary: z.boolean().optional(),
});

export const locationCreateSchema = z.object({
  cityId: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  areaLabel: z.string().trim().min(2).max(120),
  isResidential: z.boolean(),
  addressLine1: z.string().trim().min(4).max(200),
  addressLine2: z.string().trim().max(200).optional(),
  postalCode: z.string().trim().min(4).max(12),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accessInstructions: z.string().trim().max(500).optional(),
  parkingNotes: z.string().trim().max(300).optional(),
  amenities: z.array(z.string().trim().max(40)).max(15).default([]),
});

export const chargerCreateSchema = z.object({
  locationId: z.string().min(1),
  name: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(1000),
  chargerType: chargerTypeSchema,
  connectorStandard: connectorStandardSchema,
  currentType: z.enum(["ac", "dc"]),
  maxPowerKw: z.number().min(0.5).max(500),
  voltageV: z.number().int().min(100).max(1000),
  phases: z.union([z.literal(1), z.literal(3)]),
  supportedCategories: z.array(vehicleCategorySchema).min(1),
  pricingModel: z.enum(["per_kwh", "per_hour"]),
  pricePerKwhPaise: z.number().int().min(0).max(100000),
  pricePerHourPaise: z.number().int().min(0).max(500000),
  bookingMode: z.enum(["instant", "manual"]),
  minSlotMinutes: z.number().int().min(15).max(240).default(30),
  maxSlotMinutes: z.number().int().min(30).max(720).default(240),
  cableProvided: z.boolean().default(true),
  weatherProtected: z.boolean().default(true),
  safetyEquipmentNote: z.string().trim().max(300).optional(),
  status: z.enum(["draft", "active", "paused"]).optional(),
});

export const availabilityUpdateSchema = z.object({
  rules: z.array(
    z.object({
      dayOfWeek: z.number().int().min(0).max(6),
      startMinute: z.number().int().min(0).max(1439),
      endMinute: z.number().int().min(1).max(1440),
      isAvailable: z.boolean(),
    })
  ),
  exceptions: z
    .array(
      z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        isBlocked: z.boolean(),
        reason: z.string().trim().max(200).optional(),
        startMinute: z.number().int().min(0).max(1439).optional(),
        endMinute: z.number().int().min(1).max(1440).optional(),
      })
    )
    .optional(),
});

export const bookingCreateSchema = z.object({
  chargerId: z.string().min(1),
  vehicleId: z.string().min(1),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  notes: z.string().trim().max(400).optional(),
});

export const bookingActionSchema = z.object({
  action: z.enum([
    "accept",
    "decline",
    "cancel",
    "start_session",
    "complete_session",
    "dispute",
  ]),
  reason: z.string().trim().max(500).optional(),
  meterStartKwh: z.number().min(0).max(1000000).optional(),
  meterEndKwh: z.number().min(0).max(1000000).optional(),
  energyDeliveredKwh: z.number().min(0).max(500).optional(),
});

export const verificationSubmitSchema = z.object({
  documentRefs: z
    .array(
      z.object({
        kind: z.string().trim().min(2).max(60),
        label: z.string().trim().min(2).max(120),
        fileRef: z.string().trim().min(2).max(250),
      })
    )
    .min(1, "Attach at least one verification document reference"),
  safetyDeclarationAccepted: z.literal(true, {
    errorMap: () => ({
      message: "You must confirm the equipment safety and compliance declaration",
    }),
  }),
  notes: z.string().trim().max(500).optional(),
});

export const reviewCreateSchema = z.object({
  bookingId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(10, "Please share at least 10 characters").max(1200),
});

export const reviewResponseSchema = z.object({
  body: z.string().trim().min(5).max(800),
});

export const assistRequestSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  context: z
    .object({
      cityId: z.string().optional(),
      vehicleId: z.string().optional(),
      chargerIds: z.array(z.string()).max(4).optional(),
      bookingId: z.string().optional(),
      confirmAction: z.boolean().optional(),
    })
    .optional(),
});
