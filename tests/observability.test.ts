import { describe, expect, it } from "vitest";
import { scrubSentryEvent } from "@/lib/observability/sentry-scrub";

describe("Sentry privacy filtering", () => {
  it("removes request, user, breadcrumb, context, and exception-message data", () => {
    const event = {
      message: "Failed request for driver@example.test",
      request: {
        url: "https://urja.example/api?token=secret",
        headers: { authorization: "Bearer secret" },
        data: { address: "private address" },
      },
      user: { email: "driver@example.test", ip_address: "203.0.113.4" },
      extra: { password: "secret" },
      contexts: { profile: { profile_id: "driver@example.test", address: "private address" } },
      breadcrumbs: [{ category: "fetch", data: { url: "https://urja.example" } }],
      tags: {
        route: "/api/v1/payments/checkout",
        email: "driver@example.test",
      },
      exception: { values: [{ type: "Error", value: "private address in error" }] },
    };

    const scrubbed = scrubSentryEvent(event);

    expect(scrubbed.request).toBeUndefined();
    expect(scrubbed.user).toBeUndefined();
    expect(scrubbed.extra).toBeUndefined();
    expect(scrubbed.contexts).toBeUndefined();
    expect(scrubbed.breadcrumbs).toEqual([]);
    expect(scrubbed.message).toBeUndefined();
    expect(scrubbed.exception?.values?.[0]?.value).toBe("[redacted]");
    expect(scrubbed.tags).toEqual({ route: "/api/v1/payments/checkout" });
  });
});
