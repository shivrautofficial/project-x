"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CONNECTOR_LABELS } from "@/config/constants";
import { Button, Card, Input, Label, PageHeader, Select, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import type { ChargerType, ConnectorStandard, LocationEntity } from "@/types/domain";

export default function NewListingPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [locations, setLocations] = useState<LocationEntity[]>([]);
  const [locationId, setLocationId] = useState("");
  const [showNewLocation, setShowNewLocation] = useState(false);
  const [providerVerified, setProviderVerified] = useState<boolean | null>(null);
  const [overviewLoaded, setOverviewLoaded] = useState(false);
  const [overviewLoadFailed, setOverviewLoadFailed] = useState(false);

  // Location fields
  const [locName, setLocName] = useState("");
  const [areaLabel, setAreaLabel] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [postalCode, setPostalCode] = useState("560001");
  const [cityId, setCityId] = useState("bengaluru");
  const [isResidential, setIsResidential] = useState(true);

  // Charger fields
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [connector, setConnector] = useState<ConnectorStandard>("type_2");
  const [chargerType, setChargerType] = useState<ChargerType>("ac_fast");
  const [currentType, setCurrentType] = useState<"ac" | "dc">("ac");
  const [maxPowerKw, setMaxPowerKw] = useState("7.4");
  const [voltageV, setVoltageV] = useState("230");
  const [phases, setPhases] = useState<"1" | "3">("1");
  const [priceRupees, setPriceRupees] = useState("15");
  const [bookingMode, setBookingMode] = useState<"instant" | "manual">("manual");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/v1/provider/overview")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Provider details could not be loaded."))))
      .then((j) => {
        const locs = j.locations || [];
        setLocations(locs);
        setProviderVerified(
          (j.providers || []).some(
            (provider: { verificationStatus?: string; verification_status?: string }) =>
              (provider.verificationStatus ?? provider.verification_status) === "verified"
          )
        );
        if (locs.length > 0) setLocationId(locs[0].id);
        else setShowNewLocation(true);
      })
      .catch(() => setOverviewLoadFailed(true))
      .finally(() => setOverviewLoaded(true));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overviewLoaded || providerVerified !== true) {
      toast(
        providerVerified === false
          ? "Provider verification must be approved before publishing."
          : "Provider details are unavailable. Refresh and try again.",
        "error"
      );
      return;
    }
    setSubmitting(true);
    try {
      let targetLocationId = locationId;
      if (showNewLocation || !targetLocationId) {
        const locRes = await fetch("/api/v1/provider/locations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cityId,
            name: locName,
            areaLabel,
            isResidential,
            addressLine1,
            postalCode,
            lat: cityId === "mumbai" ? 19.076 : cityId === "pune" ? 18.5204 : 12.9716,
            lng: cityId === "mumbai" ? 72.8777 : cityId === "pune" ? 73.8567 : 77.5946,
            amenities: ["Covered parking"],
          }),
        });
        const locJson = await locRes.json();
        if (!locRes.ok) {
          toast(locJson?.error?.message || "Could not create location.", "error");
          return;
        }
        targetLocationId = locJson.location.id;
      }

      const res = await fetch("/api/v1/provider/chargers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId: targetLocationId,
          name,
          description,
          chargerType,
          connectorStandard: connector,
          currentType,
          maxPowerKw: Number(maxPowerKw),
          voltageV: Number(voltageV),
          phases: Number(phases) as 1 | 3,
          supportedCategories: ["4w_hatch", "4w_sedan", "4w_suv"],
          pricingModel: "per_kwh",
          pricePerKwhPaise: Math.round(Number(priceRupees) * 100),
          pricePerHourPaise: 0,
          bookingMode,
          status: "active",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json?.error?.message || "Could not create charger.", "error");
        return;
      }
      toast("Charging point published!", "success");
      router.push("/provider/listings");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="New Listing"
        title="Add a charging point"
        description="Enter accurate connector, voltage, and power specifications. Residential addresses remain hidden publicly."
      />

      {overviewLoaded && overviewLoadFailed && (
        <Card role="alert" className="border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          Provider details could not be loaded. Refresh and try again.
        </Card>
      )}

      {overviewLoaded && !overviewLoadFailed && providerVerified === false && (
        <Card className="border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          Provider verification must be approved before charging points can be published.
        </Card>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <Card className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-urja-ink">1. Location / Site</h2>
            {locations.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowNewLocation((v) => !v)}
              >
                {showNewLocation ? "Use existing site" : "+ Create new site"}
              </Button>
            )}
          </div>

          {!showNewLocation && locations.length > 0 ? (
            <div>
              <Label htmlFor="locationId">Select location</Label>
              <Select id="locationId" value={locationId} onChange={(e) => setLocationId(e.target.value)}>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.areaLabel})
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="locationName">Location title</Label>
                <Input id="locationName" required value={locName} onChange={(e) => setLocName(e.target.value)} placeholder="Home Driveway / Tech Park Bay" />
              </div>
              <div>
                <Label htmlFor="locationArea">Public area label</Label>
                <Input id="locationArea" required value={areaLabel} onChange={(e) => setAreaLabel(e.target.value)} placeholder="Indiranagar 100ft Rd Area" />
              </div>
              <div>
                <Label htmlFor="cityId">City</Label>
                <Select id="cityId" value={cityId} onChange={(e) => setCityId(e.target.value)}>
                  <option value="bengaluru">Bengaluru</option>
                  <option value="mumbai">Mumbai</option>
                  <option value="delhi-ncr">Delhi NCR</option>
                  <option value="pune">Pune</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="postalCode">Postal code</Label>
                <Input id="postalCode" required value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="addressLine1">Exact street address (private if residential)</Label>
                <Input id="addressLine1" required value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} placeholder="House/Plot number & lane" />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-urja-ink sm:col-span-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isResidential}
                  onChange={(e) => setIsResidential(e.target.checked)}
                  className="h-4 w-4 accent-[#0d9f54]"
                />
                Residential site (mask exact coordinates publicly until booking confirmed)
              </label>
            </div>
          )}
        </Card>

        <Card className="space-y-4 p-6">
          <h2 className="text-sm font-semibold text-urja-ink">2. Charger Specifications</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="chargerName">Charger display name</Label>
              <Input id="chargerName" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Bay 1 — 7.4 kW Type 2 AC Wallbox" />
            </div>
            <div>
              <Label htmlFor="connector">Connector standard</Label>
              <Select id="connector" value={connector} onChange={(e) => setConnector(e.target.value as ConnectorStandard)}>
                {Object.entries(CONNECTOR_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="chargerType">Charger type</Label>
              <Select id="chargerType" value={chargerType} onChange={(e) => setChargerType(e.target.value as ChargerType)}>
                <option value="ac_slow">AC Slow</option>
                <option value="ac_fast">AC Fast</option>
                <option value="dc_fast">DC Fast</option>
                <option value="dc_ultra">DC Ultra</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="currentType">Current type</Label>
              <Select id="currentType" value={currentType} onChange={(e) => setCurrentType(e.target.value as "ac" | "dc")}>
                <option value="ac">AC</option>
                <option value="dc">DC</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="maxPowerKw">Max power (kW)</Label>
              <Input id="maxPowerKw" type="number" step="0.1" required value={maxPowerKw} onChange={(e) => setMaxPowerKw(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="voltageV">Voltage (V)</Label>
              <Input id="voltageV" type="number" required value={voltageV} onChange={(e) => setVoltageV(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="phases">Phases</Label>
              <Select id="phases" value={phases} onChange={(e) => setPhases(e.target.value as "1" | "3")}>
                <option value="1">1-phase</option>
                <option value="3">3-phase</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="priceRupees">Price (₹ per kWh)</Label>
              <Input id="priceRupees" type="number" step="0.5" required value={priceRupees} onChange={(e) => setPriceRupees(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="bookingMode">Booking mode</Label>
              <Select id="bookingMode" value={bookingMode} onChange={(e) => setBookingMode(e.target.value as "instant" | "manual")}>
                <option value="manual">Manual approval</option>
                <option value="instant">Instant booking</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="chargerDescription">Description &amp; safety equipment</Label>
              <Textarea id="chargerDescription" required minLength={10} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe bay access, earthing/MCB/RCBO safety protection, cable availability…" />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="submit" disabled={submitting || !overviewLoaded || providerVerified !== true}>
              {submitting ? "Publishing…" : "Publish charging point"}
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
