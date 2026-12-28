import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { okJson } from "@/lib/http/response";

export async function POST() {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
  return okJson({ ok: true });
}
