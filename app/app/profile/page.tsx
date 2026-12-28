"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Badge, Button, Card, Input, Label, PageHeader, Select } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import type { Profile } from "@/types/domain";

export default function ProfilePage() {
  const { toast } = useToast();
  const [user, setUser] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("bengaluru");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/v1/auth/me")
      .then((r) => r.json())
      .then((j) => {
        if (j.user) {
          setUser(j.user);
          setFullName(j.user.fullName);
          setPhone(j.user.phone || "");
          setCity(j.user.preferredCityId || "bengaluru");
        }
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, phone, preferredCityId: city }),
      });
      if (res.ok) {
        const j = await res.json();
        setUser(j.user);
        toast("Profile updated.", "success");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Profile & capabilities"
        description="Manage your shared URJA identity and view your server-assigned roles."
      />
      <Card className="p-6">
        {user && (
          <div className="mb-5 flex flex-wrap items-center gap-2 border-b border-urja-border pb-4">
            <span className="text-xs font-medium text-urja-muted">Active capabilities:</span>
            {user.capabilities.map((c) => (
              <Badge key={c} tone="green">{c}</Badge>
            ))}
            <Link href="/onboarding" className="ml-auto text-xs font-semibold text-urja-ink underline">
              + Add provider capability
            </Link>
          </div>
        )}
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Full name</Label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div>
            <Label>Phone</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <Label>Preferred city</Label>
            <Select value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="bengaluru">Bengaluru</option>
              <option value="mumbai">Mumbai</option>
              <option value="delhi-ncr">Delhi NCR</option>
              <option value="pune">Pune</option>
            </Select>
          </div>
          <div className="flex items-end justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
