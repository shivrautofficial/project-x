"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const FAQ_ITEMS = [
  {
    q: "How does URJA check whether a charger fits my EV?",
    a: "Compatibility is evaluated deterministically against your vehicle's connector standards (such as Type 2, CCS2, or 15A 3-pin), current type (AC/DC), onboard power limit, and the bay's supported vehicle categories — never assumed solely by brand.",
  },
  {
    q: "Are private homeowners' exact addresses shown publicly?",
    a: "No. Residential listings display only an approximate area (~350–450 m offset) in search results and map previews. Exact street addresses and gate instructions unlock strictly for the customer after an authorised booking confirmation.",
  },
  {
    q: "What is the difference between Instant and Manual bookings?",
    a: "Instant bookings place a short-lived hold (15 min) while payment completes through URJA's checkout. Manual bookings send a request to the host, who can accept or decline before the payment deadline opens. Both use overlap protection to prevent double bookings.",
  },
  {
    q: "Are real payments enabled right now?",
    a: "No. In this MVP build, payments operate strictly in sandbox mode behind a gateway adapter. Live payment processing remains disabled until provider onboarding, contractual, tax, electrical-safety, and RBI marketplace compliance reviews are complete.",
  },
  {
    q: "Do I need separate accounts to both book and host chargers?",
    a: "No. URJA uses a single shared identity supporting multiple capabilities. A driver can add private-provider or commercial-provider capabilities later from onboarding without creating another login.",
  },
  {
    q: "How are provider ratings kept trustworthy?",
    a: "Reviews are enforced server-side and at the database level so only customers with a completed booking can leave a rating and review. Sample demo data never includes fabricated customer testimonials.",
  },
];

export function FaqAccordion() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="divide-y divide-urja-border rounded-2xl border border-urja-border bg-white">
      {FAQ_ITEMS.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left sm:px-6 cursor-pointer"
            >
              <span className="text-sm font-semibold text-urja-ink sm:text-[15px]">
                {item.q}
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-urja-muted transition-transform",
                  isOpen && "rotate-180 text-urja-ink"
                )}
              />
            </button>
            {isOpen && (
              <div className="px-5 pb-5 text-sm leading-relaxed text-urja-muted sm:px-6">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
