"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { Button, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import type { NotificationItem } from "@/types/domain";

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);

  const load = async () => {
    const res = await fetch("/api/v1/notifications");
    if (res.ok) {
      const j = await res.json();
      setItems(j.notifications || []);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/v1/notifications")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (active && j) setItems(j.notifications || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const markAll = async () => {
    await fetch("/api/v1/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Updates"
        title="Notifications"
        description="Booking transitions, payment webhook confirmations, verification updates, and review alerts."
        action={
          items.some((n) => !n.isRead) ? (
            <Button variant="secondary" size="sm" onClick={markAll}>
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </Button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="All caught up"
          description="No notifications right now."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <Card
              key={n.id}
              className={`p-4 ${n.isRead ? "opacity-75" : "border-urja-accent-strong/40 bg-white"}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-urja-ink">{n.title}</p>
                  <p className="mt-0.5 text-xs text-urja-muted">{n.body}</p>
                  {n.href && (
                    <Link href={n.href} className="mt-2 inline-block text-xs font-medium text-urja-accent-strong hover:underline">
                      Open details →
                    </Link>
                  )}
                </div>
                <span className="shrink-0 font-mono text-[10px] text-urja-muted">
                  {formatDateTime(n.createdAt)}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
