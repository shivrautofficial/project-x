import Link from "next/link";
import { ArrowRight, CalendarCheck2, Cpu, ShieldCheck, Wallet } from "lucide-react";
import { Card, PageHeader } from "@/components/ui/primitives";

export const metadata = { title: "How URJA Works" };

export default function HowItWorksPage() {
  const steps = [
    {
      n: "01",
      icon: <Cpu className="h-5 w-5" />,
      title: "Match real vehicle & charger specs",
      body: "Enter your EV's connector standards (Type 2, CCS2, AC001, DC001, 15A), AC/DC power caps, and vehicle category. URJA blocks incompatible bookings server-side so you never reserve a plug that will not fit.",
    },
    {
      n: "02",
      icon: <CalendarCheck2 className="h-5 w-5" />,
      title: "Choose instant hold or manual approval",
      body: "Commercial hubs typically enable instant booking with a 15-minute reservation hold. Private hosts can opt for manual confirmation before opening the payment deadline. Overlapping reservations are blocked.",
    },
    {
      n: "03",
      icon: <Wallet className="h-5 w-5" />,
      title: "Transparent server-calculated checkout",
      body: "Prices, 8% marketplace fee, and GST on the service fee are computed strictly on the server in integer paise. Payments run in sandbox mode while compliance approvals are pending.",
    },
    {
      n: "04",
      icon: <ShieldCheck className="h-5 w-5" />,
      title: "Session confirmation & genuine reviews",
      body: "Bookings are distinct from charging sessions. Energy figures are stored only when explicitly confirmed — never invented. Only drivers with completed bookings can submit reviews.",
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Platform Guide"
        title="How URJA works end to end"
        description="A clear look at how discovery, compatibility checking, slot reservations, sandbox checkout, and genuine reviews fit together."
      />

      <div className="mt-10 grid gap-5 sm:grid-cols-2">
        {steps.map((s) => (
          <Card key={s.n} className="p-6">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-urja-subtle text-urja-ink">
                {s.icon}
              </span>
              <span className="font-mono text-xs text-urja-muted">{s.n}</span>
            </div>
            <h2 className="mt-4 text-lg font-semibold text-urja-ink">{s.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-urja-muted">{s.body}</p>
          </Card>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/explore"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-urja-ink px-5 text-sm font-medium text-white hover:bg-urja-pine"
        >
          Browse chargers <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href="/register"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-urja-border bg-white px-5 text-sm font-medium text-urja-ink hover:bg-urja-subtle"
        >
          Create account
        </Link>
      </div>
    </div>
  );
}
