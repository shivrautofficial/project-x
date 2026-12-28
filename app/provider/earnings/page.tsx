"use client";

import React, { useEffect, useState } from "react";
import { Card, PageHeader } from "@/components/ui/primitives";
import { formatDateTime, formatPaise } from "@/lib/utils";
import type { LedgerEntry, ProviderBalanceSummary } from "@/types/domain";

export default function ProviderEarningsPage() {
  const [balance, setBalance] = useState<ProviderBalanceSummary | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);

  useEffect(() => {
    fetch("/api/v1/provider/overview")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j) {
          setBalance(j.balance);
          setEntries(j.ledgerEntries || []);
        }
      });
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Ledger"
        title="Earnings ledger"
        description="Derived from append-only credit, fee, refund, and payout entries. Never manually editable."
      />

      {balance && (
        <div className="grid gap-4 sm:grid-cols-4">
          {[
            { label: "Available balance", val: balance.availablePaise },
            { label: "Pending (in-flight)", val: balance.pendingPaise },
            { label: "Gross booking credits", val: balance.totalEarnedPaise },
            { label: "Platform fees (8%)", val: balance.totalFeesPaise },
          ].map((k) => (
            <Card key={k.label} className="p-4">
              <p className="text-xs text-urja-muted">{k.label}</p>
              <p className="mt-1 font-mono text-xl font-semibold text-urja-ink">
                {formatPaise(k.val, true)}
              </p>
            </Card>
          ))}
        </div>
      )}

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-urja-border bg-urja-canvas text-urja-muted">
            <tr>
              <th className="px-4 py-3">Description</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-urja-border">
            {entries.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-urja-muted">
                  No ledger entries yet. Captured sandbox bookings post credit &amp; fee entries here.
                </td>
              </tr>
            ) : (
              entries.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3">{e.description}</td>
                  <td className="px-4 py-3 font-mono">{e.entryType}</td>
                  <td className="px-4 py-3">{e.status}</td>
                  <td className={`px-4 py-3 font-mono font-semibold ${e.amountPaise >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                    {formatPaise(e.amountPaise, true)}
                  </td>
                  <td className="px-4 py-3 text-urja-muted">{formatDateTime(e.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
