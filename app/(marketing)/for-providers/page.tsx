import Link from "next/link";
import { ArrowRight, CheckCircle2, Lock, SlidersHorizontal, Wallet } from "lucide-react";
import { Card, PageHeader } from "@/components/ui/primitives";

export const metadata = { title: "For Private Providers" };

export default function ForProvidersPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Private Hosting"
        title="Share your underutilised EV charger on your terms"
        description="Onboard under your existing URJA account, keep your residential address protected, and manage availability and bookings from a dedicated Provider Hub."
        action={
          <Link
            href="/onboarding"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-urja-ink px-5 text-sm font-medium text-white hover:bg-urja-pine"
          >
            Start provider onboarding <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {[
          {
            icon: <Lock className="h-5 w-5" />,
            title: "Residential privacy by default",
            body: "Public map pins use a deterministic ~350–450 m offset. Exact gate instructions unlock only after confirmed booking.",
          },
          {
            icon: <SlidersHorizontal className="h-5 w-5" />,
            title: "Schedule & approval control",
            body: "Set weekly availability windows, block exceptions, pick per-kWh or per-hour rates, and choose manual or instant bookings.",
          },
          {
            icon: <Wallet className="h-5 w-5" />,
            title: "Ledger-tracked earnings",
            body: "Every booking credit, fee debit, and refund reversal writes an immutable ledger entry rather than trusting a mutable number.",
          },
        ].map((f) => (
          <Card key={f.title} className="p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-urja-subtle text-urja-ink">
              {f.icon}
            </div>
            <h2 className="mt-4 text-base font-semibold text-urja-ink">{f.title}</h2>
            <p className="mt-2 text-sm text-urja-muted">{f.body}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-8 p-6">
        <h3 className="text-base font-semibold text-urja-ink">Safety before sharing</h3>
        <p className="mt-2 text-sm leading-relaxed text-urja-muted">
          Only list properly installed EV charging equipment with suitable earthing and protective
          breakers (MCB/RCCB/RCBO). URJA does not permit unqualified modifications or unsafe public
          sharing. Verification submissions require explicit safety declaration acceptance and
          platform review before any verified badge appears.
        </p>
        <ul className="mt-4 grid gap-2 text-sm text-urja-ink sm:grid-cols-2">
          {[
            "Dedicated circuit & earthing required",
            "Accurate connector & kW specifications",
            "Clear photo verification package",
            "Independent legal/electrical check recommended",
          ].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-urja-accent-strong" />
              {item}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
