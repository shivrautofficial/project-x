import { describe, it, expect, afterEach } from "vitest";
import {
  checkDistributedRateLimit,
  checkRateLimit,
  checkSameOrigin,
  getRateLimitPolicy,
} from "@/lib/security/guards";
import { getWebhookSecret } from "@/lib/env";

describe("Security Guards", () => {
  const originalVercel = process.env.VERCEL;
  const originalWebhookSecret = process.env.PAYMENT_WEBHOOK_SECRET;
  const originalRedisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const originalRedisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;

    if (originalWebhookSecret === undefined) delete process.env.PAYMENT_WEBHOOK_SECRET;
    else process.env.PAYMENT_WEBHOOK_SECRET = originalWebhookSecret;

    if (originalRedisUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = originalRedisUrl;
    if (originalRedisToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = originalRedisToken;
    globalThis.fetch = originalFetch;
  });

  it("blocks cross-origin state-changing API requests", () => {
    const req = new Request("https://project-x-urja.vercel.app/api/v1/bookings", {
      method: "POST",
      headers: {
        host: "project-x-urja.vercel.app",
        origin: "https://evil.example",
      },
    });
    const res = checkSameOrigin(req);
    expect(res).not.toBeNull();
    expect(res?.status).toBe(403);
  });

  it("allows same-origin mutating requests and exempts HMAC webhook path", () => {
    const sameOriginReq = new Request("https://project-x-urja.vercel.app/api/v1/bookings", {
      method: "POST",
      headers: {
        host: "project-x-urja.vercel.app",
        origin: "https://project-x-urja.vercel.app",
      },
    });
    expect(checkSameOrigin(sameOriginReq)).toBeNull();

    const webhookReq = new Request("https://project-x-urja.vercel.app/api/v1/payments/webhook", {
      method: "POST",
      headers: {
        host: "project-x-urja.vercel.app",
        origin: "https://gateway.example",
      },
    });
    expect(checkSameOrigin(webhookReq)).toBeNull();
  });

  it("requires Origin for cookie-authenticated mutations but not signed webhooks", () => {
    const cookieRequest = new Request("https://project-x-urja.vercel.app/api/v1/bookings", {
      method: "POST",
      headers: { cookie: "urja_session=session-value" },
    });
    expect(checkSameOrigin(cookieRequest)?.status).toBe(403);

    const webhookRequest = new Request("https://project-x-urja.vercel.app/api/v1/payments/webhook", {
      method: "POST",
      headers: { cookie: "urja_session=ignored", origin: "https://gateway.example" },
    });
    expect(checkSameOrigin(webhookRequest)).toBeNull();
  });

  it("uses explicit limits for auth, booking, payments, webhooks, and verification", () => {
    expect(getRateLimitPolicy("/api/v1/auth/login", "POST")).toEqual({
      maxRequests: 10,
      windowMs: 60_000,
    });
    expect(getRateLimitPolicy("/api/v1/auth/forgot-password", "POST")?.maxRequests).toBe(5);
    expect(getRateLimitPolicy("/api/v1/bookings", "POST")?.maxRequests).toBe(10);
    expect(getRateLimitPolicy("/api/v1/payments/checkout", "POST")?.maxRequests).toBe(10);
    expect(getRateLimitPolicy("/api/v1/payments/webhook", "POST")?.maxRequests).toBe(120);
    expect(getRateLimitPolicy("/api/v1/provider/verification", "POST")?.maxRequests).toBe(5);
    expect(getRateLimitPolicy("/api/v1/bookings", "GET")).toBeNull();
  });

  it("fails closed in production when shared rate limiting is not configured", async () => {
    process.env.VERCEL = "1";
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;

    await expect(
      checkDistributedRateLimit({
        key: "test-ip:/api/v1/auth/login",
        maxRequests: 10,
        windowMs: 60_000,
      })
    ).resolves.toMatchObject({ allowed: false, unavailable: true });
  });

  it("uses the shared Redis REST limiter with a hashed key", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
    let body: unknown;
    globalThis.fetch = async (_input, init) => {
      body = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ result: [3, 2500] }), { status: 200 });
    };

    const result = await checkDistributedRateLimit({
      key: "203.0.113.12:/api/v1/auth/login",
      maxRequests: 2,
      windowMs: 60_000,
    });

    expect(result).toEqual({ allowed: false, retryAfterSec: 3 });
    expect(body).toEqual(
      expect.arrayContaining([expect.stringMatching(/^urja:rate-limit:v1:[a-f0-9]{64}$/)])
    );
    expect(JSON.stringify(body)).not.toContain("203.0.113.12");
  });

  it("enforces in-memory fixed-window rate limits cleanly", () => {
    const key = `test-ip:${Date.now()}`;
    expect(checkRateLimit({ key, maxRequests: 2, windowMs: 60_000 }).allowed).toBe(true);
    expect(checkRateLimit({ key, maxRequests: 2, windowMs: 60_000 }).allowed).toBe(true);
    const blocked = checkRateLimit({ key, maxRequests: 2, windowMs: 60_000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });

  it("refuses hardcoded fallback webhook secret on hosted Vercel environments", () => {
    delete process.env.PAYMENT_WEBHOOK_SECRET;
    process.env.VERCEL = "1";
    expect(() => getWebhookSecret()).toThrow(/PAYMENT_WEBHOOK_SECRET/);
  });
});
