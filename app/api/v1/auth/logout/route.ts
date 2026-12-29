import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      const store = await cookies();
      store.delete(SESSION_COOKIE_NAME);
      return errJson("AUTH_LOGOUT_FAILED", "Unable to complete sign out. Please try again.", 500);
    }
  }
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
  return okJson({ ok: true });
}
