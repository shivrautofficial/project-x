export function getAppOrigin(requestUrl: string): string {
  const configuredUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined);
  const candidate = configuredUrl ? new URL(configuredUrl) : new URL(requestUrl);

  if (candidate.protocol !== "https:" && candidate.protocol !== "http:") {
    throw new Error("NEXT_PUBLIC_APP_URL must use HTTP or HTTPS.");
  }

  const isLocalhost =
    candidate.hostname === "localhost" ||
    candidate.hostname === "127.0.0.1" ||
    candidate.hostname === "::1";
  if (
    process.env.NODE_ENV === "production" &&
    (!configuredUrl || isLocalhost || candidate.protocol !== "https:")
  ) {
    throw new Error("Configure NEXT_PUBLIC_APP_URL with the approved HTTPS application URL.");
  }

  return candidate.origin;
}

export function getAuthCallbackUrl(requestUrl: string, nextPath: string): string {
  const callbackUrl = new URL("/api/v1/auth/callback", getAppOrigin(requestUrl));
  callbackUrl.searchParams.set("next", getSafeRedirectPath(nextPath, "/app/dashboard"));
  return callbackUrl.toString();
}

export function getSafeRedirectPath(
  candidate: string | null | undefined,
  fallback: string
): string {
  if (!candidate?.startsWith("/") || candidate.startsWith("//")) return fallback;

  const base = new URL("https://urja.invalid");
  const target = new URL(candidate, base);
  if (target.origin !== base.origin) return fallback;
  return `${target.pathname}${target.search}${target.hash}`;
}
