"use client";

import React, { useEffect, useState } from "react";
import { CreditCard } from "lucide-react";
import { Badge, Card, EmptyState, PageHeader, Skeleton } from "@/components/ui/primitives";
import { formatDateTime, formatPaise } from "@/lib/utils";
import type { Payment, Refund } from "@/types/domain";

export default function CustomerPaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/payments")
      .then((r) => (r.ok ? r.json() : { payments: [], refunds: [] }))
      .then((j) => {
        setPayments(j.payments || []);
        setRefunds(j.refunds || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sandbox Billing"
        title="Payments & refunds"
        description="Live payments are disabled by default. All records below come from the sandbox payment adapter."
      />
      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : payments.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-5 w-5" />}
          title="No payment records yet"
          description="Complete a booking checkout in sandbox mode to inspect signed webhook payment records."
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-urja-border bg-urja-canvas text-urja-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Order ID</th>
                <th className="px-4 py-3 font-medium">Mode</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-urja-border">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono">{p.gatewayOrderId}</td>
                  <td className="px-4 py-3 uppercase">{p.mode}</td>
                  <td className="px-4 py-3">
                    <Badge tone={p.status === "captured" ? "green" : p.status === "failed" ? "red" : "amber"}>
                      {p.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold">{formatPaise(p.amountPaise, true)}</td>
                  <td className="px-4 py-3 text-urja-muted">{formatDateTime(p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {refunds.length > 0 && (
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-urja-ink">Refund records</h2>
          <div className="mt-3 space-y-2 text-xs">
            {refunds.map((r) => (
              <div key={r.id} className="flex items-center justify-between border-t border-urja-border pt-2">
                <span>{r.reason}</span>
                <span className="font-mono font-semibold">{formatPaise(r.amountPaise, true)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
