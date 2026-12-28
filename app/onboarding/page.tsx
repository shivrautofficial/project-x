"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Car, Home, ArrowRight, CheckCircle2 } from "lucide-react";
import { UrjaLogo } from "@/components/layout/brand";
import { Button, Card, Input, Label, Select, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

type Mode = "customer" | "private_provider" | "business_provider";

export default function OnboardingPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [mode, setMode] = useState<Mode>("customer");
  const [preferredCityId, setPreferredCityId] = useState("bengaluru");
  const [displayName, setDisplayName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [businessRegistrationNo, setBusinessRegistrationNo] = useState("");
  const [bio, setBio] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          preferredCityId,
          displayName: displayName || undefined,
          legalName: legalName || undefined,
          businessRegistrationNo: businessRegistrationNo || undefined,
          bio: bio || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          toast("Please sign in first to complete onboarding.", "error");
          router.push("/login");
          return;
        }
        toast(data?.error?.message || "Could not complete onboarding.", "error");
        return;
      }
      toast("Onboarding updated under your shared URJA account!", "success");
      router.push(mode === "customer" ? "/app/dashboard" : "/provider/dashboard");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const options: Array<{
    id: Mode;
    icon: React.ReactNode;
    title: string;
    desc: string;
  }> = [
    {
      id: "customer",
      icon: <Car className="h-5 w-5" />,
      title: "EV Driver",
      desc: "Add your vehicle specs, discover compatible chargers, and book slots.",
    },
    {
      id: "private_provider",
      icon: <Home className="h-5 w-5" />,
      title: "Private Host",
      desc: "Share your residential wallbox or covered 15A bay with privacy masking.",
    },
    {
      id: "business_provider",
      icon: <Building2 className="h-5 w-5" />,
      title: "Commercial Operator",
      desc: "Create multiple station locations with independent charging points.",
    },
  ];

  return (
    <div className="min-h-screen bg-urja-canvas px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <UrjaLogo />
          <span className="text-xs text-urja-muted">Multi-capability onboarding</span>
        </div>

        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-urja-ink">
            How would you like to use URJA?
          </h1>
          <p className="mt-1.5 text-sm text-urja-muted">
            You can activate additional capabilities later at any time using this same account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            {options.map((opt) => {
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={cn(
                    "relative flex flex-col items-start rounded-xl border p-4 text-left transition-colors cursor-pointer",
                    active
                      ? "border-urja-accent-strong bg-white ring-2 ring-urja-accent/30"
                      : "border-urja-border bg-white/80 hover:bg-white"
                  )}
                >
                  {active && (
                    <CheckCircle2 className="absolute right-3 top-3 h-4 w-4 text-urja-accent-strong" />
                  )}
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-urja-subtle text-urja-ink">
                    {opt.icon}
                  </span>
                  <span className="mt-3 text-sm font-semibold text-urja-ink">{opt.title}</span>
                  <span className="mt-1 text-xs leading-relaxed text-urja-muted">{opt.desc}</span>
                </button>
              );
            })}
          </div>

          <Card className="space-y-4 p-6">
            <div>
              <Label htmlFor="onb-city">Preferred launch city</Label>
              <Select
                id="onb-city"
                value={preferredCityId}
                onChange={(e) => setPreferredCityId(e.target.value)}
              >
                <option value="bengaluru">Bengaluru</option>
                <option value="mumbai">Mumbai</option>
                <option value="delhi-ncr">Delhi NCR</option>
                <option value="pune">Pune</option>
              </Select>
            </div>

            {mode !== "customer" && (
              <>
                <div>
                  <Label htmlFor="onb-display">
                    {mode === "business_provider" ? "Station / Brand display name" : "Host listing title"}
                  </Label>
                  <Input
                    id="onb-display"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={
                      mode === "business_provider"
                        ? "e.g., GreenVolt Mobility Hubs"
                        : "e.g., Indiranagar Covered Wallbox"
                    }
                  />
                </div>

                {mode === "business_provider" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="onb-legal">Registered legal name</Label>
                      <Input
                        id="onb-legal"
                        value={legalName}
                        onChange={(e) => setLegalName(e.target.value)}
                        placeholder="Pvt Ltd / LLP name"
                      />
                    </div>
                    <div>
                      <Label htmlFor="onb-cin">Registration / CIN (optional)</Label>
                      <Input
                        id="onb-cin"
                        value={businessRegistrationNo}
                        onChange={(e) => setBusinessRegistrationNo(e.target.value)}
                        placeholder="CIN / UDYAM"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <Label htmlFor="onb-bio">Short description</Label>
                  <Textarea
                    id="onb-bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Describe your parking access, equipment, or station amenities."
                  />
                </div>
              </>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving…" : "Continue to workspace"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        </form>
      </div>
    </div>
  );
}
