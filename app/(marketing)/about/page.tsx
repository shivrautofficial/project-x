import { Card, PageHeader } from "@/components/ui/primitives";

export const metadata = { title: "About URJA" };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="About"
        title="Building dependable EV charging infrastructure through trust and software."
        description="URJA is a web-first EV charging marketplace launching city by city, pairing private residential supply with verified commercial stations."
      />
      <div className="mt-8 space-y-5 text-sm leading-relaxed text-urja-muted">
        <Card className="p-6">
          <h2 className="text-base font-semibold text-urja-ink">Why two-sided charging matters</h2>
          <p className="mt-2">
            Public fast-charging corridors solve highway travel, yet daily urban EV drivers still
            face fragmented discovery, uncertain connector compatibility, and unbooked congestion.
            Meanwhile, thousands of home wallboxes and commercial parking bays sit idle for large
            parts of the day. URJA brings both supply types into one specification-checked,
            booking-safe marketplace.
          </p>
        </Card>
        <Card className="p-6">
          <h2 className="text-base font-semibold text-urja-ink">Our principles</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>No fake statistics, fake testimonials, or unverified badges.</li>
            <li>Compatibility verified from actual vehicle and charger specifications.</li>
            <li>Privacy by default for residential providers.</li>
            <li>Sandbox-first payments until legal, tax, and regulatory sign-off is complete.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
