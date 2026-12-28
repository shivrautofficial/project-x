import { Card, PageHeader } from "@/components/ui/primitives";

export const metadata = { title: "Terms of Use" };

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Legal Draft"
        title="Terms of Use"
        description="Draft MVP terms outline. Subject to formal legal review before public live launch."
      />
      <Card className="mt-8 space-y-4 p-6 text-sm leading-relaxed text-urja-muted">
        <p>
          <strong className="text-urja-ink">1. MVP Sandbox Notice:</strong> This application build
          runs payment processing exclusively in sandbox mode. No real financial transactions or
          binding commercial supply obligations are created during sandbox testing.
        </p>
        <p>
          <strong className="text-urja-ink">2. Accuracy of Specifications:</strong> Both EV owners
          and charging providers are responsible for entering accurate connector, current type,
          voltage, and power specifications.
        </p>
        <p>
          <strong className="text-urja-ink">3. Reviews &amp; Conduct:</strong> Reviews may be
          submitted only for completed bookings and must reflect genuine charging experiences.
        </p>
        <p>
          <strong className="text-urja-ink">4. Suspension &amp; Moderation:</strong> Authorised
          administrators may suspend listings or accounts that fail safety or verification checks.
        </p>
      </Card>
    </div>
  );
}
