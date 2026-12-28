import { getCurrentUser } from "@/lib/auth/session";
import { runUrjaAssist } from "@/features/assistant/service";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { assistRequestSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in to use URJA Assist.", 401);

  const parsed = assistRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Enter a question.", 400);
  }

  const db = getSandboxDb();
  const result = await runUrjaAssist({
    db,
    user,
    message: parsed.data.message,
    context: parsed.data.context,
  });

  return okJson(result);
}
