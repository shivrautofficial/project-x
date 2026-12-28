import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client for trusted server-only operations (e.g., signed payment
 * webhooks and background hold expiry). NEVER import in client components.
 */
export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Supabase service role credentials are not configured.");
  }
  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
