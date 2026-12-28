import { getPublicIntegrationFlags } from "@/lib/env";
import { okJson } from "@/lib/http/response";

export async function GET() {
  return okJson({
    ok: true,
    service: "urja-api-v1",
    timestamp: new Date().toISOString(),
    integrations: getPublicIntegrationFlags(),
  });
}
