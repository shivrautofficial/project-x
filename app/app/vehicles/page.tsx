"use client";

import React, { useEffect, useState } from "react";
import { Car, Plus, Trash2 } from "lucide-react";
import { CONNECTOR_LABELS, VEHICLE_CATEGORY_LABELS, VEHICLE_PRESETS } from "@/config/constants";
import { Badge, Button, Card, EmptyState, Input, Label, PageHeader, Select } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import type { ConnectorStandard, Vehicle, VehicleCategory } from "@/types/domain";

export default function VehiclesPage() {
  const { toast } = useToast();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [showAdd, setShowAdd] = useState(false);

  const [make, setMake] = useState("Tata");
  const [model, setModel] = useState("Nexon EV");
  const [year, setYear] = useState("2025");
  const [category, setCategory] = useState<VehicleCategory>("4w_suv");
  const [connectors, setConnectors] = useState<ConnectorStandard[]>(["type_2", "ccs2"]);
  const [maxAcKw, setMaxAcKw] = useState("7.2");
  const [maxDcKw, setMaxDcKw] = useState("50");
  const [batteryKwh, setBatteryKwh] = useState("40.5");

  const load = async () => {
    const res = await fetch("/api/v1/vehicles");
    if (res.ok) {
      const j = await res.json();
      setVehicles(j.vehicles || []);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/v1/vehicles")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (active && j) setVehicles(j.vehicles || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const applyPreset = (idx: number) => {
    const p = VEHICLE_PRESETS[idx];
    setMake(p.make);
    setModel(p.model);
    setCategory(p.category);
    setConnectors(p.connectors);
    setMaxAcKw(String(p.maxAcKw));
    setMaxDcKw(String(p.maxDcKw));
    setBatteryKwh(String(p.batteryKwh));
  };

  const toggleConnector = (c: ConnectorStandard) => {
    setConnectors((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
    );
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/vehicles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        make,
        model,
        year: Number(year),
        category,
        connectors,
        maxAcKw: Number(maxAcKw),
        maxDcKw: Number(maxDcKw),
        batteryKwh: Number(batteryKwh),
      }),
    });
    const j = await res.json();
    if (!res.ok) {
      toast(j?.error?.message || "Could not save vehicle.", "error");
      return;
    }
    toast("Vehicle added!", "success");
    setShowAdd(false);
    load();
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/v1/vehicles/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Vehicle removed.", "info");
      load();
    }
  };

  const handlePrimary = async (id: string) => {
    const res = await fetch(`/api/v1/vehicles/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPrimary: true }),
    });
    if (res.ok) {
      toast("Primary vehicle updated.", "success");
      load();
    } else {
      toast("Could not update primary vehicle.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Garage"
        title="My vehicles"
        description="Accurate connector and AC/DC power specifications power URJA's compatibility checks."
        action={
          <Button onClick={() => setShowAdd((v) => !v)}>
            <Plus className="h-4 w-4" />
            Add vehicle
          </Button>
        }
      />

      {showAdd && (
        <Card className="p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-urja-muted">
            Quick presets (editable)
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {VEHICLE_PRESETS.map((p, i) => (
              <button
                key={`${p.make}-${p.model}`}
                type="button"
                onClick={() => applyPreset(i)}
                className="rounded-lg border border-urja-border bg-urja-canvas px-2.5 py-1 text-xs font-medium hover:bg-urja-subtle cursor-pointer"
              >
                {p.make} {p.model}
              </button>
            ))}
          </div>

          <form onSubmit={handleAdd} className="mt-5 grid gap-4 sm:grid-cols-3">
            <div>
              <Label>Manufacturer</Label>
              <Input value={make} onChange={(e) => setMake(e.target.value)} required />
            </div>
            <div>
              <Label>Model</Label>
              <Input value={model} onChange={(e) => setModel(e.target.value)} required />
            </div>
            <div>
              <Label>Year</Label>
              <Input type="number" value={year} onChange={(e) => setYear(e.target.value)} required />
            </div>
            <div>
              <Label>Category</Label>
              <Select value={category} onChange={(e) => setCategory(e.target.value as VehicleCategory)}>
                {Object.entries(VEHICLE_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Max AC (kW)</Label>
              <Input type="number" step="0.1" value={maxAcKw} onChange={(e) => setMaxAcKw(e.target.value)} required />
            </div>
            <div>
              <Label>Max DC (kW)</Label>
              <Input type="number" step="0.1" value={maxDcKw} onChange={(e) => setMaxDcKw(e.target.value)} required />
            </div>
            <div>
              <Label>Battery (kWh)</Label>
              <Input type="number" step="0.1" value={batteryKwh} onChange={(e) => setBatteryKwh(e.target.value)} required />
            </div>
            <div className="sm:col-span-2">
              <Label>Supported connectors</Label>
              <div className="flex flex-wrap gap-2">
                {Object.entries(CONNECTOR_LABELS).map(([k, v]) => {
                  const key = k as ConnectorStandard;
                  const checked = connectors.includes(key);
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => toggleConnector(key)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        checked
                          ? "border-urja-accent-strong bg-emerald-50 text-emerald-900"
                          : "border-urja-border bg-white text-urja-muted"
                      }`}
                    >
                      {v.short}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2 sm:col-span-3">
              <Button type="button" variant="secondary" onClick={() => setShowAdd(false)}>
                Cancel
              </Button>
              <Button type="submit">Save vehicle</Button>
            </div>
          </form>
        </Card>
      )}

      {vehicles.length === 0 ? (
        <EmptyState
          icon={<Car className="h-5 w-5" />}
          title="No vehicles saved"
          description="Add your EV to automatically filter compatible charging points."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {vehicles.map((v) => (
            <Card key={v.id} className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-urja-ink">
                      {v.make} {v.model}
                    </h3>
                    {v.isPrimary && <Badge tone="green">Primary</Badge>}
                  </div>
                  <p className="text-xs text-urja-muted">
                    {VEHICLE_CATEGORY_LABELS[v.category]} · {v.year} · {v.batteryKwh} kWh
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {!v.isPrimary && (
                    <Button variant="secondary" size="sm" onClick={() => handlePrimary(v.id)}>
                      Set primary
                    </Button>
                  )}
                  <button
                  type="button"
                  onClick={() => handleDelete(v.id)}
                  className="rounded p-1 text-urja-muted hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  aria-label="Delete vehicle"
                >
                  <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 font-mono text-[11px]">
                {v.connectors.map((c) => (
                  <Badge key={c}>{CONNECTOR_LABELS[c].short}</Badge>
                ))}
                <Badge tone="neutral">AC {v.maxAcKw} kW</Badge>
                <Badge tone="neutral">DC {v.maxDcKw} kW</Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
