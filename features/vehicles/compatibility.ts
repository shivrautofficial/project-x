import { CONNECTOR_LABELS, VEHICLE_CATEGORY_LABELS } from "@/config/constants";
import type { Charger, CompatibilityResult, Vehicle } from "@/types/domain";

/**
 * Deterministic specification-based EV-to-charger compatibility check.
 * Never assumes compatibility purely from manufacturer or vehicle category.
 */
export function evaluateCompatibility(
  vehicle: Pick<Vehicle, "category" | "connectors" | "maxAcKw" | "maxDcKw" | "make" | "model">,
  charger: Pick<
    Charger,
    "connectorStandard" | "currentType" | "maxPowerKw" | "supportedCategories" | "voltageV"
  >
): CompatibilityResult {
  const reasons: string[] = [];
  const warnings: string[] = [];

  const hasConnector = vehicle.connectors.includes(charger.connectorStandard);
  if (!hasConnector) {
    reasons.push(
      `Connector mismatch: ${vehicle.make} ${vehicle.model} supports ${vehicle.connectors
        .map((c) => CONNECTOR_LABELS[c].short)
        .join(", ")}, while this charger provides ${CONNECTOR_LABELS[charger.connectorStandard].short}.`
    );
  }

  const categorySupported = charger.supportedCategories.includes(vehicle.category);
  if (!categorySupported) {
    reasons.push(
      `Vehicle category not listed by host: this bay accepts ${charger.supportedCategories
        .map((c) => VEHICLE_CATEGORY_LABELS[c])
        .join(", ")}.`
    );
  }

  const vehicleLimitKw =
    charger.currentType === "dc" ? vehicle.maxDcKw : vehicle.maxAcKw;

  if (vehicleLimitKw <= 0) {
    reasons.push(
      `${vehicle.make} ${vehicle.model} does not declare ${charger.currentType.toUpperCase()} charging support.`
    );
  }

  if (reasons.length > 0) {
    return {
      compatible: false,
      status: "incompatible",
      effectivePowerKw: 0,
      reasons,
      warnings,
    };
  }

  const effectivePowerKw = Math.round(Math.min(vehicleLimitKw, charger.maxPowerKw) * 10) / 10;

  if (effectivePowerKw < charger.maxPowerKw) {
    warnings.push(
      `Charging speed will be capped at ${effectivePowerKw} kW by your vehicle's onboard ${charger.currentType.toUpperCase()} limit (charger supplies up to ${charger.maxPowerKw} kW).`
    );
    return {
      compatible: true,
      status: "compatible_limited",
      effectivePowerKw,
      reasons: [
        `Matches ${CONNECTOR_LABELS[charger.connectorStandard].short} (${charger.currentType.toUpperCase()}) connector and vehicle category.`,
      ],
      warnings,
    };
  }

  return {
    compatible: true,
    status: "compatible",
    effectivePowerKw,
    reasons: [
      `Direct ${CONNECTOR_LABELS[charger.connectorStandard].short} match at up to ${effectivePowerKw} kW.`,
    ],
    warnings,
  };
}
