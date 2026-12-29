import { afterEach, describe, expect, it, vi } from "vitest";
import { getAuthCallbackUrl, getSafeRedirectPath } from "@/lib/auth/redirects";
import { isEmailConfigured } from "@/lib/env";
import { renderTransactionalEmail } from "@/lib/email/templates";
import { insertNotificationOnce } from "@/lib/notifications";
import { createInitialSandboxDatabase, verifyPassword } from "@/lib/store/seed-data";
import type { SupabaseClient } from "@supabase/supabase-js";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Auth redirect safety", () => {
  it("builds same-origin callback URLs and falls back from external redirect paths", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://urja-test.example");
    const callback = new URL(getAuthCallbackUrl("http://ignored.test", "//attacker.test"));

    expect(callback.origin).toBe("https://urja-test.example");
    expect(callback.pathname).toBe("/api/v1/auth/callback");
    expect(callback.searchParams.get("next")).toBe("/app/dashboard");
    expect(getSafeRedirectPath("/reset-password?from=email", "/app/dashboard")).toBe(
      "/reset-password?from=email"
    );
    expect(getSafeRedirectPath("https://attacker.test", "/app/dashboard")).toBe(
      "/app/dashboard"
    );
  });

  it("requires a configured HTTPS application URL in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");

    expect(() => getAuthCallbackUrl("http://localhost:3000", "/app/dashboard")).toThrow(
      /approved HTTPS/
    );
  });
});

describe("Sandbox account safety", () => {
  it("does not assign seeded profiles a shared predictable password", () => {
    const db = createInitialSandboxDatabase();

    expect(
      db.passwords.some((password) =>
        verifyPassword("urja-demo-password", password.salt, password.hash)
      )
    ).toBe(false);
    expect(new Set(db.passwords.map((password) => password.salt)).size).toBe(
      db.passwords.length
    );
  });
});

describe("Transactional communication", () => {
  it("does not enable outbound email with missing or placeholder sender settings", () => {
    vi.stubEnv("RESEND_API_KEY", "test-key");
    vi.stubEnv("EMAIL_FROM", "URJA <no-reply@urja.example>");
    expect(isEmailConfigured()).toBe(false);

    vi.stubEnv("EMAIL_FROM", "URJA <approved-sender@example.org>");
    expect(isEmailConfigured()).toBe(true);

    vi.stubEnv("EMAIL_FROM", "");
    expect(isEmailConfigured()).toBe(false);
  });

  it("renders a safe booking decision email without exposing supplied markup", () => {
    const email = renderTransactionalEmail({
      kind: "booking_decision",
      to: "driver@example.test",
      reference: "URJ-123",
      stationName: '<img src=x onerror="alert(1)">',
      decision: "accepted",
    });

    expect(email.subject).toBe("Booking accepted: URJ-123");
    expect(email.html).not.toContain("<img");
    expect(email.html).toContain("&lt;img");
    expect(email.text).toContain('<img src=x onerror="alert(1)">');
    expect(email.html).not.toContain("residential address");
  });

  it("retries a transient RPC failure without changing the stable event key", async () => {
    const rpc = vi
      .fn()
      .mockRejectedValueOnce(new Error("network unavailable"))
      .mockResolvedValue({ error: null });
    await insertNotificationOnce({ rpc } as unknown as SupabaseClient, {
      type: "booking_accepted",
      entity_id: "booking-id",
    });

    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenNthCalledWith(1, "create_authorized_notification", {
      p_type: "booking_accepted",
      p_entity_id: "booking-id",
    });
    expect(rpc).toHaveBeenNthCalledWith(2, "create_authorized_notification", {
      p_type: "booking_accepted",
      p_entity_id: "booking-id",
    });
  });
});
