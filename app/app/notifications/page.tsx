"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { Button, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import type { NotificationItem } from "@/types/domain";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/v1/notifications");
      if (!response.ok) {
        setLoadError("Unable to load notifications. Refresh to try again.");
        return;
      }
      const json = await response.json();
      setItems(json.notifications || []);
      setLoadError(null);
    } catch {
      setLoadError("Unable to load notifications. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try {
        const response = await fetch("/api/v1/notifications");
        if (!response.ok) {
          if (active) setLoadError("Unable to load notifications. Refresh to try again.");
          return;
        }
        const json = await response.json();
        if (active) {
          setItems(json.notifications || []);
          setLoadError(null);
        }
      } catch {
        if (active) {
          setLoadError("Unable to load notifications. Check your connection and try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void initialLoad();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel("urja-driver-notifications")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications" },
        () => load()
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "notifications" },
        () => void load()
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setLoadError("Live updates are unavailable. Your saved notifications remain accessible.");
        }
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [load]);

  const markRead = async (id?: string) => {
    try {
      const response = await fetch("/api/v1/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { id } : { markAllRead: true }),
      });
      if (!response.ok) {
        setLoadError("Unable to update notification status. Try again.");
        return;
      }
      await load();
    } catch {
      setLoadError("Unable to update notification status. Check your connection and try again.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Updates"
        title="Notifications"
        description="Booking transitions, payment webhook confirmations, verification updates, and review alerts."
        action={
          items.some((n) => !n.isRead) ? (
            <Button variant="secondary" size="sm" onClick={() => void markRead()}>
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </Button>
          ) : undefined
        }
      />

      {loadError && <p role="alert" className="text-sm text-red-700">{loadError}</p>}
      {loading ? (
        <p role="status" className="text-sm text-urja-muted">Loading notifications…</p>
      ) : items.length === 0 && !loadError ? (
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
                  {!n.isRead && (
                    <button
                      type="button"
                      className="mt-2 block text-xs font-medium text-urja-ink underline underline-offset-2"
                      onClick={() => void markRead(n.id)}
                    >
                      Mark as read
                    </button>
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
