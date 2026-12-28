import { GST_RATE_ON_FEE, PLATFORM_FEE_RATE } from "@/config/constants";
import type { BookingPricing, Charger } from "@/types/domain";

/**
 * Computes authoritative server-side booking pricing in integer paise.
 * Never trust prices or totals sent from the client.
 */
export function calculateBookingPricing(args: {
  charger: Pick<
    Charger,
    "pricingModel" | "pricePerKwhPaise" | "pricePerHourPaise" | "maxPowerKw"
  >;
  durationMinutes: number;
  effectivePowerKw: number;
}): BookingPricing {
  const safeDuration = Math.max(15, Math.round(args.durationMinutes));
  const hours = safeDuration / 60;
  // Estimate kWh conservatively (85% real-world utilization efficiency factor)
  const rawPower = args.effectivePowerKw > 0 ? args.effectivePowerKw : args.charger.maxPowerKw;
  const estimatedKwh = Math.round(rawPower * hours * 0.85 * 10) / 10;

  const isPerHour = args.charger.pricingModel === "per_hour";
  const unitRatePaise = isPerHour
    ? args.charger.pricePerHourPaise
    : args.charger.pricePerKwhPaise;

  const baseAmountPaise = isPerHour
    ? Math.round(unitRatePaise * hours)
    : Math.round(unitRatePaise * estimatedKwh);

  const platformFeePaise = Math.round(baseAmountPaise * PLATFORM_FEE_RATE);
  const gstPaise = Math.round(platformFeePaise * GST_RATE_ON_FEE);
  const totalAmountPaise = baseAmountPaise + platformFeePaise + gstPaise;
  const providerNetPaise = Math.max(0, baseAmountPaise - platformFeePaise);

  return {
    pricingModel: args.charger.pricingModel,
    durationMinutes: safeDuration,
    estimatedKwh,
    unitRatePaise,
    baseAmountPaise,
    platformFeePaise,
    gstPaise,
    totalAmountPaise,
    providerNetPaise,
  };
}
