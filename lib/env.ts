import type { DataMode } from "@/types/domain";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

export function getDataMode(): DataMode {
  return isSupabaseConfigured() ? "supabase" : "sandbox";
}

export function isLivePaymentsEnabled(): boolean {
  return (
    process.env.PAYMENTS_MODE === "live" &&
    process.env.ENABLE_LIVE_PAYMENTS === "true"
  );
}

export function getPaymentMode(): "sandbox" | "live" {
  return isLivePaymentsEnabled() ? "live" : "sandbox";
}

export function isOpenAIConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

export function isMapsConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN ||
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  );
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export function getSessionSecret(): string {
  return (
    process.env.URJA_SESSION_SECRET ||
    "urja-local-dev-sandbox-secret-change-in-production"
  );
}

export function getWebhookSecret(): string {
  return (
    process.env.PAYMENT_WEBHOOK_SECRET ||
    "urja-sandbox-webhook-hmac-secret-local"
  );
}

export function getPublicIntegrationFlags() {
  return {
    dataMode: getDataMode(),
    paymentMode: getPaymentMode(),
    livePaymentsEnabled: isLivePaymentsEnabled(),
    supabaseConfigured: isSupabaseConfigured(),
    mapsConfigured: isMapsConfigured(),
    openAIConfigured: isOpenAIConfigured(),
    emailConfigured: isEmailConfigured(),
  };
}
