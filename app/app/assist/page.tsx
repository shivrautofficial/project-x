"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Send, Sparkles, ShieldCheck } from "lucide-react";
import { Badge, Button, Card, Input, PageHeader } from "@/components/ui/primitives";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  toolCalls?: string[];
  suggestions?: Array<{ label: string; href?: string }>;
  mode?: string;
}

const PROMPTS = [
  "Find compatible CCS2 chargers near me",
  "Check my latest booking status",
  "How do I cancel a booking safely?",
  "Open a support ticket",
];

export default function UrjaAssistPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Welcome to URJA Assist. I answer using strictly scoped server tools — I never invent availability, prices, compatibility, or payment status. What can I check for you?",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const send = async (text: string, confirmAction = false) => {
    if (!text.trim()) return;
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setInput("");
    setSending(true);
    try {
      const res = await fetch("/api/v1/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, context: { confirmAction } }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply || data?.error?.message || "Unable to respond.",
          toolCalls: data.toolCallsUsed,
          suggestions: data.suggestions,
          mode: data.mode,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Contextual Assistant"
        title="URJA Assist"
        description="Permission-aware helper for charger discovery, compatibility, booking status, and support escalation."
      />

      <div className="flex flex-wrap gap-2">
        {PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => send(p)}
            className="rounded-lg border border-urja-border bg-white px-3 py-1.5 text-xs font-medium text-urja-ink hover:bg-urja-subtle cursor-pointer"
          >
            {p}
          </button>
        ))}
      </div>

      <Card className="flex min-h-[420px] flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-urja-border bg-urja-canvas px-4 py-2.5 text-[11px] text-urja-muted">
          <span className="inline-flex items-center gap-1.5 font-medium text-urja-ink">
            <Sparkles className="h-3.5 w-3.5 text-urja-accent-strong" />
            Scoped Server Tool Mode
          </span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            No unrestricted DB access
          </span>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-urja-ink text-white"
                    : "border border-urja-border bg-urja-canvas text-urja-ink"
                }`}
              >
                <p className="whitespace-pre-line">{m.content}</p>
                {m.toolCalls && m.toolCalls.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {m.toolCalls.map((t) => (
                      <Badge key={t} tone="green">tool: {t}</Badge>
                    ))}
                  </div>
                )}
                {m.suggestions && m.suggestions.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {m.suggestions.map((s) =>
                      s.href ? (
                        <Link
                          key={s.label}
                          href={s.href}
                          className="rounded-lg border border-urja-border bg-white px-2.5 py-1 text-xs font-medium text-urja-ink hover:bg-urja-subtle"
                        >
                          {s.label} →
                        </Link>
                      ) : null
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex gap-2 border-t border-urja-border bg-white p-3"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about chargers, connectors, or booking status…"
            disabled={sending}
          />
          <Button type="submit" disabled={sending || !input.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </Card>
    </div>
  );
}
