import { NextResponse, type NextRequest } from "next/server";
import { getAppOrigin, getSafeRedirectPath } from "@/lib/auth/redirects";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const appOrigin = getAppOrigin(request.url);
  const nextPath = getSafeRedirectPath(request.nextUrl.searchParams.get("next"), "/app/dashboard");
  const destination = new URL(nextPath, appOrigin);
  const errorDestination = new URL(
    nextPath === "/reset-password" ? "/reset-password" : "/verify-email",
    appOrigin
  );

  if (!isSupabaseConfigured()) {
    errorDestination.searchParams.set("error", "auth_unavailable");
    return NextResponse.redirect(errorDestination);
  }

  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    errorDestination.searchParams.set("error", "link_invalid_or_expired");
    return NextResponse.redirect(errorDestination);
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    errorDestination.searchParams.set("error", "link_invalid_or_expired");
    return NextResponse.redirect(errorDestination);
  }

  return NextResponse.redirect(destination);
}
