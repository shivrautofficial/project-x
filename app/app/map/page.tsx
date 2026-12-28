import { getCurrentUser } from "@/lib/auth/session";
import { searchChargersService } from "@/features/discovery/service";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { ChargerExplorer } from "@/components/chargers/charger-explorer";
import { PageHeader } from "@/components/ui/primitives";

export default async function AppMapPage() {
  const user = await getCurrentUser();
  const db = getSandboxDb();
  const vehicles = user ? db.vehicles.filter((v) => v.userId === user.id) : [];
  const chargers = searchChargersService({ db, viewer: user, filters: {} });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Map Explorer"
        title="Map view"
        description="Residential pins display an approximate privacy radius until booking confirmation."
      />
      <ChargerExplorer
        initialChargers={chargers}
        cities={db.cities}
        vehicles={vehicles}
        defaultView="map"
      />
    </div>
  );
}
