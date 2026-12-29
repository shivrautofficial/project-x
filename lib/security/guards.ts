import { NextResponse } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Webhook endpoints authenticate via cryptographic HMAC signatures rather than
 * browser cookies, so they are exempt from Origin CSRF checks.
 */
const HMAC_WEBHOOK_PATHS = new Set(["/api/v1/payments/webhook"]);
const RATE_LIMIT_SCRIPT = `
local count = redis.call("INCR", KEYS[1])
if count == 1 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
local ttl = redis.call("PTTL", KEYS[1])
return {count, ttl}
`;

export interface RateLimitPolicy {
  maxRequests: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
  unavailable?: boolean;
}

export function getRateLimitPolicy(
  pathname: string,
  method: string
): RateLimitPolicy | null {
  if (method.toUpperCase() !== "POST") return null;
  if (pathname === "/api/v1/auth/login") return { maxRequests: 10, windowMs: 60_000 };
  if (pathname === "/api/v1/auth/register") return { maxRequests: 5, windowMs: 60_000 };
  if (
    pathname === "/api/v1/auth/forgot-password" ||
    pathname === "/api/v1/auth/reset-password" ||
    pathname === "/api/v1/auth/resend-confirmation"
  ) {
    return { maxRequests: 5, windowMs: 60_000 };
  }
  if (pathname === "/api/v1/payments/webhook") {
    return { maxRequests: 120, windowMs: 60_000 };
  }
  if (pathname === "/api/v1/payments/checkout") return { maxRequests: 10, windowMs: 60_000 };
  if (pathname === "/api/v1/payments/refund") return { maxRequests: 5, windowMs: 60_000 };
  if (pathname === "/api/v1/payments/sandbox/complete") {
    return { maxRequests: 10, windowMs: 60_000 };
  }
  if (pathname === "/api/v1/bookings") return { maxRequests: 10, windowMs: 60_000 };
  if (pathname === "/api/v1/provider/verification") {
    return { maxRequests: 5, windowMs: 60_000 };
  }
  if (pathname === "/api/v1/assist") return { maxRequests: 20, windowMs: 60_000 };
  return null;
}

/**
 * Verifies that cookie-authenticated mutating API requests originate from the
 * same host (or configured NEXT_PUBLIC_APP_URL), mitigating cross-site request
 * forgery. Requests without Origin are allowed only if they have no recognized
 * session cookie and are not marked cross-site; handlers still require Auth/RBAC.
 */
export function checkSameOrigin(request: Request): NextResponse | null {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) return null;

  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/")) return null;
  if (HMAC_WEBHOOK_PATHS.has(url.pathname)) return null;

  const originHeader = request.headers.get("origin");
  if (!originHeader) {
    const hasSessionCookie = (request.headers.get("cookie") || "")
      .split(";")
      .some((cookie) => {
        const name = cookie.split("=", 1)[0].trim();
        return (
          name === "urja_session" ||
          /^sb-[a-z0-9-]+-auth-token(?:\.\d+)?$/i.test(name)
        );
      });
    if (hasSessionCookie || request.headers.get("sec-fetch-site") === "cross-site") {
      return originRequiredResponse();
    }
    return null;
  }

  try {
    const origin = new URL(originHeader).origin.toLowerCase();
    const requestHost = (
      request.headers.get("x-forwarded-host") ||
      request.headers.get("host") ||
      url.host
    )
      .split(",")[0]
      .trim()
      .toLowerCase();
    const requestProtocol =
      request.headers.get("x-forwarded-proto")?.split(",")[0].trim().toLowerCase() ||
      url.protocol.slice(0, -1).toLowerCase();

    const allowedOrigins = new Set<string>([`${requestProtocol}://${requestHost}`]);
    if (process.env.NEXT_PUBLIC_APP_URL) {
      try {
        allowedOrigins.add(new URL(process.env.NEXT_PUBLIC_APP_URL).origin.toLowerCase());
      } catch {
        // Ignore malformed optional env URL
      }
    }

    if (!allowedOrigins.has(origin)) {
      return NextResponse.json(
        {
          error: {
            code: "CSRF_ORIGIN_MISMATCH",
            message: "Cross-origin state-changing request rejected.",
          },
        },
        { status: 403 }
      );
    }
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_ORIGIN",
          message: "Malformed Origin header.",
        },
      },
      { status: 403 }
    );
  }

  return null;
}

function originRequiredResponse() {
  return NextResponse.json(
    {
      error: {
        code: "ORIGIN_REQUIRED",
        message: "Origin is required for cookie-authenticated state changes.",
      },
    },
    { status: 403 }
  );
}

const buckets = new Map<string, { count: number; resetAt: number }>();

export function getClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

export function checkRateLimit(args: {
  key: string;
  maxRequests: number;
  windowMs: number;
}): RateLimitResult {
  const now = Date.now();
  const existing = buckets.get(args.key);

  // Periodically prune expired buckets to avoid unbounded growth
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }

  if (!existing || existing.resetAt <= now) {
    buckets.set(args.key, { count: 1, resetAt: now + args.windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= args.maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export async function checkDistributedRateLimit(args: {
  key: string;
  maxRequests: number;
  windowMs: number;
}): Promise<RateLimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    if (process.env.NODE_ENV === "production" || process.env.VERCEL === "1") {
      return { allowed: false, retryAfterSec: 60, unavailable: true };
    }
    return checkRateLimit(args);
  }

  try {
    const endpoint = new URL(url);
    if (endpoint.protocol !== "https:") {
      return { allowed: false, retryAfterSec: 60, unavailable: true };
    }
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(args.key)
    );
    const hashedKey = Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        "EVAL",
        RATE_LIMIT_SCRIPT,
        "1",
        `urja:rate-limit:v1:${hashedKey}`,
        String(args.windowMs),
      ]),
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) return { allowed: false, retryAfterSec: 60, unavailable: true };
    const payload = (await response.json()) as { result?: unknown };
    if (
      !Array.isArray(payload.result) ||
      !Number.isFinite(Number(payload.result[0])) ||
      !Number.isFinite(Number(payload.result[1]))
    ) {
      return { allowed: false, retryAfterSec: 60, unavailable: true };
    }
    const count = Number(payload.result[0]);
    const ttlMs = Number(payload.result[1]);
    return {
      allowed: count <= args.maxRequests,
      retryAfterSec:
        count <= args.maxRequests ? 0 : Math.max(1, Math.ceil(ttlMs / 1000)),
    };
  } catch {
    return { allowed: false, retryAfterSec: 60, unavailable: true };
  }
}

export function rateLimitResponse(retryAfterSec: number) {
  return NextResponse.json(
    {
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests. Please wait before retrying.",
      },
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSec),
      },
    }
  );
}

export function rateLimitUnavailableResponse() {
  return NextResponse.json(
    {
      error: {
        code: "RATE_LIMITING_UNAVAILABLE",
        message: "Request protection is temporarily unavailable.",
      },
    },
    {
      status: 503,
      headers: { "Retry-After": "60" },
    }
  );
}
