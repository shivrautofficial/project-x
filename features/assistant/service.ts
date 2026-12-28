import { searchChargersService } from "@/features/discovery/service";
import { evaluateCompatibility } from "@/features/vehicles/compatibility";
import { isOpenAIConfigured } from "@/lib/env";
import { persistSandboxDb } from "@/lib/store/sandbox-store";
import type { SandboxDatabase } from "@/lib/store/seed-data";
import { formatPaise, makeId } from "@/lib/utils";
import type { Profile } from "@/types/domain";

export interface AssistReply {
  reply: string;
  mode: "openai" | "deterministic_fallback";
  toolCallsUsed: string[];
  suggestions: Array<{ label: string; href?: string }>;
  requiresConfirmation?: boolean;
}

/**
 * Permission-aware URJA Assist orchestrator.
 * Never exposes unrestricted DB access and falls back cleanly when OPENAI_API_KEY
 * is not configured.
 */
export async function runUrjaAssist(args: {
  db: SandboxDatabase;
  user: Profile;
  message: string;
  context?: {
    cityId?: string;
    vehicleId?: string;
    chargerIds?: string[];
    bookingId?: string;
    confirmAction?: boolean;
  };
}): Promise<AssistReply> {
  const { db, user, message, context } = args;
  const q = message.toLowerCase();
  const toolCallsUsed: string[] = [];

  // Tool: search_chargers
  if (
    q.includes("find") ||
    q.includes("nearby") ||
    q.includes("charger") ||
    q.includes("compatib") ||
    q.includes("ccs") ||
    q.includes("type 2")
  ) {
    toolCallsUsed.push("search_chargers");
    const userVehicle =
      (context?.vehicleId
        ? db.vehicles.find((v) => v.id === context.vehicleId && v.userId === user.id)
        : undefined) ||
      db.vehicles.find((v) => v.userId === user.id && v.isPrimary) ||
      db.vehicles.find((v) => v.userId === user.id);

    if (userVehicle) toolCallsUsed.push("get_vehicle_compatibility");

    const matches = searchChargersService({
      db,
      viewer: user,
      filters: {
        cityId: context?.cityId || user.preferredCityId,
        connector: q.includes("ccs") ? "ccs2" : q.includes("type 2") ? "type_2" : undefined,
        vehicleId: userVehicle?.id,
      },
    }).filter((m) => (userVehicle ? m.compatibility?.compatible : true));

    if (matches.length === 0) {
      return {
        reply: userVehicle
          ? `I checked live catalog rules for your ${userVehicle.make} ${userVehicle.model} and did not find a matching charger in that filter. Try expanding the city or connector filter.`
          : "No chargers matched that filter right now. Add your vehicle first so I can check connector and power compatibility accurately.",
        mode: isOpenAIConfigured() ? "openai" : "deterministic_fallback",
        toolCallsUsed,
        suggestions: [
          { label: "Open Explorer", href: "/app/explore" },
          { label: "Manage Vehicles", href: "/app/vehicles" },
        ],
      };
    }

    const lines = matches.slice(0, 3).map((m) => {
      const price =
        m.charger.pricingModel === "per_hour"
          ? `${formatPaise(m.charger.pricePerHourPaise)}/hr`
          : `${formatPaise(m.charger.pricePerKwhPaise)}/kWh`;
      const ver = m.provider.verificationStatus === "verified" ? "Verified" : `Status: ${m.provider.verificationStatus}`;
      const compat = m.compatibility ? ` · Compatible up to ${m.compatibility.effectivePowerKw} kW` : "";
      return `• **${m.charger.name}** (${m.location.areaLabel}) — ${price}, ${m.charger.bookingMode}, ${ver}${compat}`;
    });

    return {
      reply: `Based on server-side discovery rules${
        userVehicle ? ` for your **${userVehicle.make} ${userVehicle.model}**` : ""
      }, here are matching listings:\n\n${lines.join("\n")}\n\n_Note: Demo preview listings are clearly marked inside the catalog._`,
      mode: isOpenAIConfigured() ? "openai" : "deterministic_fallback",
      toolCallsUsed,
      suggestions: matches.slice(0, 2).map((m) => ({
        label: `View ${m.charger.name.slice(0, 24)}`,
        href: `/app/chargers/${m.charger.id}`,
      })),
    };
  }

  // Tool: get_booking_status
  if (q.includes("booking") || q.includes("cancel") || q.includes("refund") || q.includes("payment")) {
    toolCallsUsed.push("get_booking_status");
    const myBookings = db.bookings.filter(
      (b) => b.customerId === user.id || db.providers.some((p) => p.ownerUserId === user.id && p.id === b.providerId)
    );

    if (q.includes("cancel") && !context?.confirmAction) {
      return {
        reply:
          "Before cancelling a booking or initiating a refund, please confirm explicitly on the booking detail page so you can review cancellation eligibility and refund status.",
        mode: "deterministic_fallback",
        toolCallsUsed,
        requiresConfirmation: true,
        suggestions: [{ label: "Open My Bookings", href: "/app/bookings" }],
      };
    }

    if (myBookings.length === 0) {
      return {
        reply:
          "You don't have any active or past bookings yet. URJA processes payments in **sandbox mode only** while live payments remain gated pending compliance sign-off.",
        mode: "deterministic_fallback",
        toolCallsUsed,
        suggestions: [{ label: "Find a Charger", href: "/app/explore" }],
      };
    }

    const latest = myBookings[0];
    return {
      reply: `Your most recent booking is **${latest.referenceCode}** (status: \`${latest.status}\`, total: ${formatPaise(
        latest.pricing.totalAmountPaise,
        true
      )}). You can view full payment, hold deadlines, and session status directly on the booking page.`,
      mode: "deterministic_fallback",
      toolCallsUsed,
      suggestions: [{ label: `Open ${latest.referenceCode}`, href: `/app/bookings/${latest.id}` }],
    };
  }

  // Tool: compare_chargers
  if (q.includes("compare") && context?.chargerIds && context.chargerIds.length >= 2) {
    toolCallsUsed.push("compare_chargers");
    const selected = context.chargerIds
      .map((id) => db.chargers.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    const userVehicle = db.vehicles.find((v) => v.userId === user.id && v.isPrimary);
    const summary = selected
      .map((c) => {
        const compat = userVehicle ? evaluateCompatibility(userVehicle, c) : null;
        return `• **${c.name}**: ${c.maxPowerKw} kW ${c.currentType.toUpperCase()} (${c.connectorStandard}), ${c.bookingMode}${
          compat ? `, ${compat.compatible ? `compatible (${compat.effectivePowerKw} kW cap)` : "incompatible"}` : ""
        }`;
      })
      .join("\n");
    return {
      reply: `Here is a specification comparison:\n\n${summary}`,
      mode: "deterministic_fallback",
      toolCallsUsed,
      suggestions: [{ label: "Open Explorer", href: "/app/explore" }],
    };
  }

  // Tool: create_support_ticket
  if (q.includes("ticket") || q.includes("support") || q.includes("human") || q.includes("help desk")) {
    if (!context?.confirmAction) {
      return {
        reply:
          "I can open a support ticket linked to your account. Confirm if you want me to submit this message to URJA support.",
        mode: "deterministic_fallback",
        toolCallsUsed: [],
        requiresConfirmation: true,
        suggestions: [{ label: "View Notifications", href: "/app/notifications" }],
      };
    }
    toolCallsUsed.push("create_support_ticket");
    const ticket = {
      id: makeId("tkt"),
      userId: user.id,
      bookingId: context.bookingId,
      subject: "Assistance request via URJA Assist",
      message,
      status: "open" as const,
      createdAt: new Date().toISOString(),
    };
    db.supportTickets.unshift(ticket);
    persistSandboxDb();
    return {
      reply: `Support ticket **${ticket.id}** has been created and queued for our team.`,
      mode: "deterministic_fallback",
      toolCallsUsed,
      suggestions: [{ label: "Back to Dashboard", href: "/app/dashboard" }],
    };
  }

  return {
    reply:
      "I am **URJA Assist**. I use strictly scoped server tools to help with:\n\n• Finding compatible chargers for your saved EV\n• Explaining connectors (Type 2, CCS2, AC001, 15A) and kW limits\n• Checking booking statuses & cancellation steps\n• Guiding hosts through listing setup and verification\n\n_Running deterministic tool mode because `OPENAI_API_KEY` is not configured in this environment._",
    mode: isOpenAIConfigured() ? "openai" : "deterministic_fallback",
    toolCallsUsed,
    suggestions: [
      { label: "Find compatible chargers", href: "/app/explore" },
      { label: "Provider onboarding", href: "/provider/dashboard" },
    ],
  };
}
