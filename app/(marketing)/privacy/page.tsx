import { Card, PageHeader } from "@/components/ui/primitives";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Legal Draft"
        title="Privacy Policy"
        description="Draft MVP privacy outline. Formal DPDP Act, 2023 counsel review is required before production launch."
      />
      <Card className="mt-8 space-y-4 p-6 text-sm leading-relaxed text-urja-muted">
        <p>
          <strong className="text-urja-ink">1. Data Minimisation:</strong> URJA collects only the
          account, vehicle specification, charger specification, booking, and verification data
          needed to operate the marketplace.
        </p>
        <p>
          <strong className="text-urja-ink">2. Residential Location Masking:</strong> Exact home
          addresses and gate codes of private providers are never returned on public endpoints.
        </p>
        <p>
          <strong className="text-urja-ink">3. Credentials &amp; Card Data:</strong> Passwords are
          never stored in custom application tables in Supabase mode (and salted-scrypt hashed in
          local sandbox mode). URJA never stores raw payment card numbers.
        </p>
        <p>
          <strong className="text-urja-ink">4. Verification Documents:</strong> Submitted identity
          and business documents are restricted strictly to the owning provider and authorised
          admin/staff reviewers.
        </p>
      </Card>
    </div>
  );
}
