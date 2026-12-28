import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Cpu,
  Home,
  Lock,
  ShieldCheck,
  Sparkles,
  Wallet,
  Zap,
} from "lucide-react";
import { searchChargersService } from "@/features/discovery/service";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { getDataMode } from "@/lib/env";
import { ProductPreview } from "@/components/landing/product-preview";
import { FaqAccordion } from "@/components/landing/faq-accordion";
import { Reveal } from "@/components/landing/motion-primitives";
import { Badge } from "@/components/ui/primitives";

export default function HomePage() {
  const db = getSandboxDb();
  const sampleChargers = searchChargersService({ db, filters: {} });
  const activeCities = db.cities.filter((c) => c.isActive);
  const dataMode = getDataMode();

  // Genuine counts directly from the active backing store — never fabricated.
  const stats = [
    {
      label: "Active launch cities",
      value: String(activeCities.length),
      note: activeCities.map((c) => c.name).join(" · "),
    },
    {
      label: "Catalog charging points",
      value: String(db.chargers.filter((c) => c.status === "active").length),
      note: dataMode === "sandbox" ? "Clearly labeled demo catalog" : "Live database listings",
    },
    {
      label: "Verified customer reviews",
      value: String(db.reviews.filter((r) => r.moderationStatus === "published").length),
      note: "Strictly gated to completed bookings",
    },
  ];

  return (
    <>
      {/* 1. HERO */}
      <section className="relative overflow-hidden bg-urja-ink text-white">
        <div className="bg-urja-grid pointer-events-none absolute inset-0 opacity-70" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-urja-accent/12 blur-[120px]"
        />

        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 lg:px-8 lg:pb-28 lg:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-xs font-medium text-white/85">
              <span className="h-1.5 w-1.5 rounded-full bg-urja-accent" />
              Launching across Bengaluru, Mumbai, Delhi NCR &amp; Pune
            </div>

            <h1 className="mt-6 text-4xl font-semibold tracking-tight text-white sm:text-6xl sm:leading-[1.06]">
              Find a charge.{" "}
              <span className="text-urja-accent">Share a charger.</span>{" "}
              Keep moving.
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
              URJA connects EV drivers with verified commercial charging stations and private hosts
              sharing underutilised chargers — with real connector compatibility checks, overlap-safe
              booking slots, and transparent pricing.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/explore"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-urja-accent px-6 text-sm font-semibold text-urja-ink transition-colors hover:bg-[#14bd65] sm:w-auto"
              >
                Find a Charger
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/for-providers"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 text-sm font-medium text-white transition-colors hover:bg-white/10 sm:w-auto"
              >
                List Your Charger
              </Link>
            </div>
          </div>

          {/* 2. INTERACTIVE PRODUCT PREVIEW */}
          <Reveal delay={0.1} className="mx-auto mt-14 max-w-5xl">
            <ProductPreview sampleChargers={sampleChargers} />
          </Reveal>
        </div>
      </section>

      {/* 3. GENUINE LIVE METRICS BAR */}
      <section className="border-b border-urja-border bg-white">
        <div className="mx-auto grid max-w-7xl divide-y divide-urja-border px-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-6 lg:px-8">
          {stats.map((s) => (
            <div key={s.label} className="py-6 sm:px-8 sm:first:pl-0">
              <p className="font-mono text-2xl font-semibold text-urja-ink sm:text-3xl">
                {s.value}
              </p>
              <p className="mt-1 text-sm font-medium text-urja-ink">{s.label}</p>
              <p className="mt-0.5 text-xs text-urja-muted">{s.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. HOW IT WORKS */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-urja-accent-strong">
              How URJA works
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-urja-ink sm:text-4xl">
              Built for predictable charging, not guesswork.
            </h2>
            <p className="mt-3 text-base text-urja-muted">
              Every listing carries real electrical specs, explicit booking rules, and honest
              verification states.
            </p>
          </Reveal>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                icon: <Cpu className="h-5 w-5" />,
                title: "Add your EV specifications",
                desc: "Save your connector standard (Type 2, CCS2, AC001, 15A), AC/DC limits, and category so URJA filters out incompatible bays automatically.",
              },
              {
                step: "02",
                icon: <CalendarCheck2 className="h-5 w-5" />,
                title: "Reserve an instant or confirmed slot",
                desc: "Server-side overlap guards prevent double bookings. Choose instant bays with short payment holds or request approval from private hosts.",
              },
              {
                step: "03",
                icon: <ShieldCheck className="h-5 w-5" />,
                title: "Charge, confirm & review",
                desc: "Exact residential instructions unlock post-confirmation. After session completion, only genuine drivers can leave ratings and feedback.",
              },
            ].map((item, i) => (
              <Reveal key={item.step} delay={i * 0.06}>
                <div className="h-full rounded-2xl border border-urja-border bg-white p-6 transition-colors hover:border-urja-ink/25">
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-urja-subtle text-urja-ink">
                      {item.icon}
                    </span>
                    <span className="font-mono text-xs font-medium text-urja-muted">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 text-base font-semibold text-urja-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-urja-muted">{item.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 5. TWO-SIDED MARKETPLACE SPLIT */}
      <section className="border-y border-urja-border bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-2">
            <Reveal>
              <div className="flex h-full flex-col justify-between rounded-2xl border border-urja-border bg-urja-canvas p-8">
                <div>
                  <Badge tone="blue">
                    <Home className="h-3 w-3" /> Private Providers
                  </Badge>
                  <h3 className="mt-4 text-2xl font-semibold tracking-tight text-urja-ink">
                    Put an idle home charger to work safely.
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-urja-muted">
                    Share your residential wallbox or covered 15A bay on your own schedule. Control
                    pricing, pick manual approval or instant bookings, and keep your street address
                    hidden until a booking is confirmed.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-sm text-urja-ink">
                    {[
                      "Approximate public map radius (~350–450 m offset)",
                      "Accept or decline manual requests inside a 24-hour window",
                      "Ledger-based earnings tracking and review responses",
                    ].map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-urja-accent-strong" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-8">
                  <Link
                    href="/for-providers"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-urja-ink hover:text-urja-accent-strong"
                  >
                    Explore private hosting <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.08}>
              <div className="flex h-full flex-col justify-between rounded-2xl border border-urja-border-dark bg-urja-ink p-8 text-white">
                <div>
                  <Badge tone="dark">
                    <Building2 className="h-3 w-3" /> Commercial Providers
                  </Badge>
                  <h3 className="mt-4 text-2xl font-semibold tracking-tight text-white">
                    List multi-bay stations on one operational spine.
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-white/75">
                    Locations and charging points are modelled as separate entities so commercial
                    operators manage multiple sites, power ratings, pricing schedules, and bays
                    independently from a single dashboard.
                  </p>
                  <ul className="mt-6 space-y-2.5 text-sm text-white/90">
                    {[
                      "Separate station location & charging-point bay hierarchy",
                      "Auditable verification review before verified badge display",
                      "Future-ready team structure and OCPP session boundary",
                    ].map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-urja-accent" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-8">
                  <Link
                    href="/for-businesses"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-urja-accent hover:text-white"
                  >
                    Explore business solutions <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 6. ARCHITECTURE / FEATURE SHOWCASE */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-urja-accent-strong">
              Platform engineering
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-urja-ink sm:text-4xl">
              Trust is a database constraint, not a tagline.
            </h2>
          </Reveal>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: <Zap className="h-4 w-4" />,
                title: "Spec-based compatibility",
                desc: "Checks connector, current type, category, and onboard kW ceiling before checkout.",
              },
              {
                icon: <Lock className="h-4 w-4" />,
                title: "Overlap-safe bookings",
                desc: "PostgreSQL exclusion constraints and server locks prevent double-booked slots.",
              },
              {
                icon: <Wallet className="h-4 w-4" />,
                title: "Ledger-backed settlements",
                desc: "Append-only fee and credit entries behind a sandbox-first payment adapter.",
              },
              {
                icon: <Sparkles className="h-4 w-4" />,
                title: "URJA Assist",
                desc: "Permission-aware assistant using strictly scoped server tools with confirmations.",
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="rounded-xl border border-urja-border bg-white p-5"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-urja-border bg-urja-subtle text-urja-ink">
                  {feat.icon}
                </span>
                <h3 className="mt-4 text-sm font-semibold text-urja-ink">{feat.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-urja-muted">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. TRUST & SAFETY CALLOUT */}
      <section className="border-y border-urja-border bg-urja-subtle/60 py-16">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight text-urja-ink">
              Verification, safety declarations &amp; transparent MVP status
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-urja-muted">
              Verified badges are displayed only when an authorised reviewer completes a
              provider&apos;s verification record. Live payments remain gated behind explicit
              compliance flags pending Indian electrical-safety, DPDP, tax, and RBI marketplace
              review.
            </p>
          </div>
          <Link
            href="/safety"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-urja-border bg-white px-5 text-sm font-medium text-urja-ink hover:bg-urja-subtle"
          >
            Read safety standards <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* 8. FAQ */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-urja-accent-strong">
              FAQ
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-urja-ink">
              Straight answers before you plug in.
            </h2>
          </div>
          <FaqAccordion />
        </div>
      </section>

      {/* 9. CLOSING CTA */}
      <section className="pb-20 sm:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-urja-ink px-6 py-14 text-center text-white sm:px-12">
            <div className="bg-urja-grid pointer-events-none absolute inset-0 opacity-60" />
            <div className="relative mx-auto max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Ready to explore compatible EV charging?
              </h2>
              <p className="mt-3 text-sm text-white/75 sm:text-base">
                Create one account to discover chargers, manage your EVs, or onboard your private
                or commercial charging equipment.
              </p>
              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-urja-accent px-6 text-sm font-semibold text-urja-ink hover:bg-[#14bd65]"
                >
                  Create free account <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/explore"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-white/20 px-6 text-sm font-medium text-white hover:bg-white/10"
                >
                  Browse public explorer
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
