"use client";

import React, { useEffect, useState } from "react";
import { VERIFICATION_STATUS_META } from "@/config/constants";
import { Badge, Button, Card, PageHeader } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";
import type { Provider, VerificationRecord } from "@/types/domain";

export default function AdminVerificationPage() {
  const { toast } = useToast();
  const [records, setRecords] = useState<VerificationRecord[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    const res = await fetch("/api/v1/admin/overview");
    if (res.ok) {
      const j = await res.json();
      setRecords(j.verificationRecords || []);
      setProviders(j.providers || []);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/v1/admin/overview")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (active && j) {
          setRecords(j.verificationRecords || []);
          setProviders(j.providers || []);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const decide = async (
    id: string,
    status: "under_review" | "verified" | "rejected" | "suspended"
  ) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/v1/admin/verification/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          reviewNote: `Admin marked status '${status}'.`,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        toast(j?.error?.message || "Decision failed.", "error");
        return;
      }
      toast(`Provider verification updated to ${status}.`, "success");
      load();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Auditable Review"
        title="Provider verification queue"
        description="Verified badges unlock strictly after an authorised reviewer approves a submission."
      />
      <div className="space-y-4">
        {records.map((rec) => {
          const prov = providers.find((p) => p.id === rec.providerId);
          return (
            <Card key={rec.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-urja-ink">
                      {prov?.displayName || rec.providerId}
                    </h2>
                    <Badge tone={VERIFICATION_STATUS_META[rec.status].tone}>
                      {VERIFICATION_STATUS_META[rec.status].label}
                    </Badge>
                    <Badge tone="neutral">{rec.providerType}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-urja-muted">
                    Submitted {formatDateTime(rec.submittedAt)} · Safety declaration:{" "}
                    {rec.safetyDeclarationAccepted ? "Accepted" : "Missing"}
                  </p>
                  <p className="mt-2 text-xs text-urja-ink">
                    Documents: {rec.documentRefs.map((d) => `${d.label} (${d.fileRef})`).join(" · ")}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busyId === rec.id}
                    onClick={() => decide(rec.id, "under_review")}
                  >
                    Mark under review
                  </Button>
                  <Button
                    size="sm"
                    variant="accent"
                    disabled={busyId === rec.id}
                    onClick={() => decide(rec.id, "verified")}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busyId === rec.id}
                    onClick={() => decide(rec.id, "rejected")}
                  >
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={busyId === rec.id}
                    onClick={() => decide(rec.id, "suspended")}
                  >
                    Suspend
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
