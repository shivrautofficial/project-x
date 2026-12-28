import { searchChargersService } from "@/features/discovery/service";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { ChargerExplorer } from "@/components/chargers/charger-explorer";
import { PageHeader } from "@/components/ui/primitives";

export const metadata = {
  title: "Explore Chargers",
};

export default function PublicExplorePage() {
  const db = getSandboxDb();
  const chargers = searchChargersService({ db, filters: {} });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6">
        <PageHeader
          eyebrow="Public Discovery"
          title="Explore EV charging points"
          description="Search verified commercial hubs and private residential chargers across launch metro cities. Residential addresses remain masked until booking confirmation."
        />
      </div>
      <ChargerExplorer initialChargers={chargers} cities={db.cities} />
    </div>
  );
}
