import { Mail, MapPin, ShieldAlert } from "lucide-react";
import { Card, PageHeader } from "@/components/ui/primitives";

export const metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Contact"
        title="Reach the URJA team"
        description="Questions about onboarding commercial sites, private host safety checks, or marketplace launch cities."
      />
      <div className="mt-8 grid gap-5 sm:grid-cols-3">
        <Card className="p-5">
          <Mail className="h-5 w-5 text-urja-accent-strong" />
          <h2 className="mt-3 text-sm font-semibold text-urja-ink">General &amp; Support</h2>
          <p className="mt-1 text-xs text-urja-muted">
            A support email will be published after an operational address is approved. Signed-in
            users can contact URJA Assist for account-specific help.
          </p>
        </Card>
        <Card className="p-5">
          <MapPin className="h-5 w-5 text-urja-accent-strong" />
          <h2 className="mt-3 text-sm font-semibold text-urja-ink">Initial Launch Cities</h2>
          <p className="mt-1 text-xs text-urja-muted">Bengaluru · Mumbai · Delhi NCR · Pune</p>
        </Card>
        <Card className="p-5">
          <ShieldAlert className="h-5 w-5 text-urja-accent-strong" />
          <h2 className="mt-3 text-sm font-semibold text-urja-ink">Authenticated Support</h2>
          <p className="mt-1 text-xs text-urja-muted">
            Signed-in users can escalate booking issues directly via URJA Assist.
          </p>
        </Card>
      </div>
    </div>
  );
}
