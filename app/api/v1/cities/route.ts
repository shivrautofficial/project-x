import { okJson } from "@/lib/http/response";
import { getSandboxDb } from "@/lib/store/sandbox-store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const includeInactive = searchParams.get("all") === "true";
  const db = getSandboxDb();
  const cities = includeInactive ? db.cities : db.cities.filter((c) => c.isActive);
  return okJson({ cities });
}
