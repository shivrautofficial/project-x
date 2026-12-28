import { Card, PageHeader } from "@/components/ui/primitives";

export default function ProviderTeamPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Commercial Ops"
        title="Team access"
        description="Schema-ready structure for commercial operators managing multiple charging stations."
      />
      <Card className="p-6 text-sm text-urja-muted">
        Authorised roles supported in <code>provider_members</code>: <code>owner</code>,{" "}
        <code>manager</code>, <code>operator</code>, and <code>viewer</code>. Email-based team
        invitations activate when email delivery is configured.
      </Card>
    </div>
  );
}
