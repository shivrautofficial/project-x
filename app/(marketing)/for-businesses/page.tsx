import Link from "next/link";
import { ArrowRight, Building2, Layers, ShieldCheck, Users } from "lucide-react";
import { Card, PageHeader } from "@/components/ui/primitives";

export const metadata = { title: "For Commercial Businesses" };

export default function ForBusinessesPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Commercial Operators"
        title="Manage stations, locations & charging bays cleanly"
        description="URJA models locations and individual charging points as separate entities so commercial operators scale across sites without spreadsheet sprawl."
        action={
          <Link
            href="/onboarding"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-urja-ink px-5 text-sm font-medium text-white hover:bg-urja-pine"
          >
            Register business <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <div className="mt-10 grid gap-5 sm:grid-cols-2">
        {[
          {
            icon: <Building2 className="h-5 w-5" />,
            title: "Multi-site station hierarchy",
            body: "Add corporate parking plazas, tech parks, or retail hubs as locations, each housing multiple independent AC and DC bays.",
          },
          {
            icon: <Layers className="h-5 w-5" />,
            title: "Independent pricing & availability",
            body: "Configure connector type, voltage, phases, power cap, tariff model, and booking mode per individual charging point.",
          },
          {
            icon: <Users className="h-5 w-5" />,
            title: "Future-ready team access",
            body: "Provider membership schema already supports owner, manager, operator, and viewer roles for multi-operator teams.",
          },
          {
            icon: <ShieldCheck className="h-5 w-5" />,
            title: "Auditable business verification",
            body: "Submit registration and electrical inspection packages into our admin review workflow. Verified badges unlock strictly after approval.",
          },
        ].map((item) => (
          <Card key={item.title} className="p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-urja-subtle text-urja-ink">
              {item.icon}
            </span>
            <h2 className="mt-4 text-base font-semibold text-urja-ink">{item.title}</h2>
            <p className="mt-2 text-sm text-urja-muted">{item.body}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
