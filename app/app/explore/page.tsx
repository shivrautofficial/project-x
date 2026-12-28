import { getCurrentUser } from "@/lib/auth/session";
import { searchChargersService } from "@/features/discovery/service";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { ChargerExplorer } from "@/components/chargers/charger-explorer";
import { PageHeader } from "@/components/ui/primitives";

export default async function AppExplorePage() {
  const user = await getCurrentUser();
  const db = getSandboxDb();
  const vehicles = user ? db.vehicles.filter((v) => v.userId === user.id) : [];
  const primary = vehicles.find((v) => v.isPrimary);
  const chargers = searchChargersService({
    db,
    viewer: user,
    filters: { vehicleId: primary?.id },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Discovery"
        title="Find a compatible charger"
        description="Listings are evaluated live against your saved vehicle specifications."
      />
      <ChargerExplorer
        initialChargers={chargers}
        cities={db.cities}
        vehicles={vehicles}
        baseDetailHref="/app/chargers"
      />
    </div>
  );
}
