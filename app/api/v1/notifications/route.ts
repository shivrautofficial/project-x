import { getCurrentUser } from "@/lib/auth/session";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb, persistSandboxDb } from "@/lib/store/sandbox-store";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) return errJson("NOTIFICATIONS_LOAD_FAILED", "Unable to load notifications.", 500);
    return okJson({
      notifications: (data || []).map((n) => ({
        id: n.id,
        userId: n.user_id,
        type: n.type,
        title: n.title,
        body: n.body,
        href: n.href || undefined,
        channel: n.channel,
        deliveryStatus: n.delivery_status,
        isRead: n.is_read,
        readAt: n.read_at || undefined,
        createdAt: n.created_at,
      })),
      unreadCount: (data || []).filter((n) => !n.is_read).length,
    });
  }

  const db = getSandboxDb();
  const notifications = db.notifications.filter((n) => n.userId === user.id);
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  return okJson({ notifications, unreadCount });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);

  const parsed = z
    .object({ id: z.string().min(1).optional(), markAllRead: z.boolean().optional() })
    .refine((value) => Boolean(value.id) !== (value.markAllRead === true), {
      message: "Provide either a notification id or markAllRead: true.",
    })
    .safeParse(await request.json().catch(() => ({})));

  if (!parsed.success) return errJson("VALIDATION_ERROR", "Invalid request.", 400);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("user_id", user.id);
    if (!parsed.data.markAllRead && parsed.data.id) query = query.eq("id", parsed.data.id);
    const { error } = await query;
    if (error) return errJson("NOTIFICATIONS_UPDATE_FAILED", "Unable to update notifications.", 500);
    return okJson({ ok: true });
  }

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
