import { FaqAccordion } from "@/components/landing/faq-accordion";
import { PageHeader } from "@/components/ui/primitives";

export const metadata = { title: "FAQ" };

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Help Center"
        title="Frequently asked questions"
        description="Key details about compatibility, residential privacy, booking rules, verification, and sandbox payments."
      />
      <div className="mt-8">
        <FaqAccordion />
      </div>
    </div>
  );
}
