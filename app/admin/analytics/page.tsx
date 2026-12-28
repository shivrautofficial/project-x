import { getSandboxDb } from "@/lib/store/sandbox-store";
import { Card, PageHeader } from "@/components/ui/primitives";

export default function AdminAnalyticsPage() {
  const db = getSandboxDb();
  const byConnector = db.chargers.reduce<Record<string, number>>((acc, c) => {
    acc[c.connectorStandard] = (acc[c.connectorStandard] || 0) + 1;
    return acc;
  }, {});
  const byCity = db.cities.map((city) => ({
    name: city.name,
    count: db.chargers.filter((c) => {
      const loc = db.locations.find((l) => l.id === c.locationId);
      return loc?.cityId === city.id;
    }).length,
  }));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Metrics" title="Marketplace analytics" description="Genuine counts computed directly from the active backing store." />
      <div className="grid gap-5 sm:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-urja-ink">Supply by connector standard</h2>
          <div className="mt-4 space-y-2.5 text-xs">
            {Object.entries(byConnector).map(([k, v]) => (
              <div key={k} className="space-y-1">
                <div className="flex justify-between">
                  <span className="font-mono">{k}</span>
                  <span className="font-semibold">{v}</span>
                </div>
                <div className="h-2 rounded-full bg-urja-subtle">
                  <div
                    className="h-2 rounded-full bg-urja-accent-strong"
                    style={{ width: `${Math.min(100, (v / Math.max(db.chargers.length, 1)) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-urja-ink">Supply by city</h2>
          <div className="mt-4 space-y-2.5 text-xs">
            {byCity.map((row) => (
              <div key={row.name} className="flex items-center justify-between border-b border-urja-border pb-2 last:border-0">
                <span>{row.name}</span>
                <span className="font-mono font-semibold">{row.count} bays</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
