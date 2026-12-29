"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { VERIFICATION_STATUS_META } from "@/config/constants";
import { Badge, Button, Card, Input, Label, PageHeader, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import type { Provider, VerificationRecord } from "@/types/domain";

export default function ProviderVerificationPage() {
  const { toast } = useToast();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [records, setRecords] = useState<VerificationRecord[]>([]);
  const [docLabel, setDocLabel] = useState("MCB/RCBO Panel & Equipment Photo");
  const [docRef, setDocRef] = useState("uploads/safety-check.pdf");
  const [notes, setNotes] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await fetch("/api/v1/provider/overview");
    if (res.ok) {
      const j = await res.json();
      setProviders(j.providers || []);
      setRecords(j.verificationRecords || []);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/v1/provider/overview")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (active && j) {
          setProviders(j.providers || []);
          setRecords(j.verificationRecords || []);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/v1/provider/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentRefs: [{ kind: "safety_doc", label: docLabel, fileRef: docRef }],
          safetyDeclarationAccepted: accepted,
          notes,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        toast(j?.error?.message || "Submission failed.", "error");
        return;
      }
      toast("Verification submitted for admin review.", "success");
      load();
    } finally {
      setBusy(false);
    }
  };

  const current = providers[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Trust & Safety"
        title="Provider verification"
        description="Verified badges appear only after an authorised reviewer approves your submission."
      />

      {current && (
        <Card className="flex items-center justify-between p-5">
          <div>
            <p className="text-sm font-semibold text-urja-ink">{current.displayName}</p>
            <p className="text-xs text-urja-muted">Current verification state</p>
          </div>
          <Badge tone={VERIFICATION_STATUS_META[current.verificationStatus].tone}>
            <ShieldCheck className="h-3.5 w-3.5" />
            {VERIFICATION_STATUS_META[current.verificationStatus].label}
          </Badge>
        </Card>
      )}

      <Card className="p-6">
        <h2 className="text-sm font-semibold text-urja-ink">Submit verification package</h2>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="documentLabel">Document label</Label>
              <Input id="documentLabel" required value={docLabel} onChange={(e) => setDocLabel(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="documentReference">Storage reference (Supabase Storage path)</Label>
              <Input id="documentReference" required value={docRef} onChange={(e) => setDocRef(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="reviewerNotes">Reviewer notes</Label>
            <Textarea id="reviewerNotes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Electrical protection details, earthing check, site permit notes…" />
          </div>
          <label className="flex items-start gap-2.5 text-xs text-urja-ink cursor-pointer">
            <input
              type="checkbox"
              required
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#0d9f54]"
            />
            <span>
              I confirm this charging equipment is properly installed with protective breakers and
              earthing, and I understand qualified regulatory/electrical review is required prior to
              public live operation.
            </span>
          </label>
          <Button type="submit" disabled={busy || !accepted}>
            {busy ? "Submitting…" : "Submit for verification"}
          </Button>
        </form>
      </Card>

      {records.length > 0 && (
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-urja-ink">Submission history</h2>
          <div className="mt-3 divide-y divide-urja-border text-xs">
            {records.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-2.5">
                <span>{r.documentRefs.map((d) => d.label).join(", ")}</span>
                <Badge tone={VERIFICATION_STATUS_META[r.status].tone}>{r.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
