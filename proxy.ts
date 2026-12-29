import { type NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import {
  checkDistributedRateLimit,
  checkSameOrigin,
  getClientIp,
  getRateLimitPolicy,
  rateLimitResponse,
  rateLimitUnavailableResponse,
} from "@/lib/security/guards";
import { createSupabaseMiddlewareClient } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  const requestId = request.headers.get("x-vercel-id") || crypto.randomUUID();
  const withRequestId = (response: NextResponse) => {
    response.headers.set("X-Request-ID", requestId);
    return response;
  };

  // Enforce same-origin CSRF check on mutating API routes (webhooks exempt via HMAC)
  const originError = checkSameOrigin(request);
  if (originError) return withRequestId(originError);

  const pathname = request.nextUrl.pathname;
  const policy = getRateLimitPolicy(pathname, request.method);
  if (policy) {
    const ip = getClientIp(request);
    const rl = await checkDistributedRateLimit({
      key: `${ip}:${pathname}`,
      ...policy,
    });
    if (rl.unavailable) return withRequestId(rateLimitUnavailableResponse());
    if (!rl.allowed) return withRequestId(rateLimitResponse(rl.retryAfterSec));
  }

  if (!isSupabaseConfigured()) {
    return withRequestId(NextResponse.next({ request }));
  }

  return withRequestId(await createSupabaseMiddlewareClient(request));
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};