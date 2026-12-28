import { AlertTriangle, Lock, ShieldCheck, Zap } from "lucide-react";
import { Card, PageHeader } from "@/components/ui/primitives";

export const metadata = { title: "Safety & Trust" };

export default function SafetyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Safety & Trust"
        title="Equipment standards, privacy & compliance notice"
        description="How URJA protects drivers, hosts, and verification integrity."
      />
      <div className="mt-8 space-y-5">
        <Card className="p-6">
          <div className="flex items-center gap-2 text-urja-ink">
            <ShieldCheck className="h-5 w-5 text-urja-accent-strong" />
            <h2 className="text-base font-semibold">Auditable verification states</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-urja-muted">
            Providers move through explicit verification states: <code>not_submitted</code>,{" "}
            <code>pending</code>, <code>under_review</code>, <code>verified</code>,{" "}
            <code>rejected</code>, and <code>suspended</code>. Only approved records display a
            verified badge.
          </p>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-2 text-urja-ink">
            <Lock className="h-5 w-5 text-urja-accent-strong" />
            <h2 className="text-base font-semibold">Residential privacy protection</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-urja-muted">
            Public discovery endpoints redact exact residential street addresses and apply a
            deterministic coordinate offset (~350–450 m). Exact location details are unlocked only
            for the owning provider, authorised admins/staff, or a customer with a confirmed,
            in-progress, or completed booking at that location.
          </p>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-2 text-urja-ink">
            <Zap className="h-5 w-5 text-urja-accent-strong" />
            <h2 className="text-base font-semibold">Electrical safety expectations</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-urja-muted">
            Do not list improvised wiring, ungrounded sockets, or modified charging equipment.
            Private and commercial hosts must declare appropriate protective devices (MCB/RCCB/RCBO)
            and accurate connector/power specifications before submitting for review.
          </p>
        </Card>

        <Card className="border-amber-200 bg-amber-50 p-6">
          <div className="flex items-center gap-2 text-amber-950">
            <AlertTriangle className="h-5 w-5 text-amber-700" />
            <h2 className="text-base font-semibold">Regulatory review disclaimer</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-amber-900">
            Implementing technical controls does <strong>not</strong> constitute legal compliance.
            Prior to live launch in India, qualified legal, tax, and engineering counsel must review
            CEA electrical safety rules, BIS EVSE standards, DISCOM tariff terms, Consumer
            Protection (E-Commerce) Rules, the DPDP Act 2023, GST/TDS obligations, public liability
            insurance, and RBI marketplace payment/settlement requirements.
          </p>
        </Card>
      </div>
    </div>
  );
}
