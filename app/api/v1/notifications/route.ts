import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { z } from "zod";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  const db = getSandboxDb();
  const notifications = db.notifications.filter((n) => n.userId === user.id);
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  return okJson({ notifications, unreadCount });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  const parsed = z
    .object({ id: z.string().optional(), markAllRead: z.boolean().optional() })
    .safeParse(await request.json().catch(() => ({})));

  if (!parsed.success) return errJson("VALIDATION_ERROR", "Invalid request.", 400);

  const db = getSandboxDb();
  for (const n of db.notifications) {
    if (n.userId !== user.id) continue;
    if (parsed.data.markAllRead || (parsed.data.id && n.id === parsed.data.id)) {
      n.isRead = true;
    }
  }
  persistSandboxDb();
  return okJson({ ok: true });
}
