import { getCurrentUser } from "@/lib/auth/session";
import { DomainError, performBookingActionService } from "@/features/bookings/service";
import { errJson, okJson } from "@/lib/http/response";
import { getSandboxDb } from "@/lib/store/sandbox-store";
import { bookingActionSchema } from "@/lib/validation/schemas";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { insertNotificationOnce } from "@/lib/notifications";
import { logEvent, reportException } from "@/lib/observability/logger";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return errJson("UNAUTHORIZED", "Sign in required.", 401);
  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errJson("INVALID_JSON", "Invalid request body.", 400);
  }

  const parsed = bookingActionSchema.safeParse(body);
  if (!parsed.success) {
    return errJson("VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid action.", 400);
  }

  try {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data: booking, error: bookingError } = await supabase
        .from("bookings")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (bookingError || !booking) throw new DomainError("BOOKING_NOT_FOUND", "Booking not found.", 404);

      const isCustomer = booking.customer_id === user.id;
      const isAdmin = user.capabilities.includes("admin") || user.capabilities.includes("staff");
      const { data: provider } = await supabase
        .from("providers")
        .select("owner_user_id")
        .eq("id", booking.provider_id)
        .maybeSingle();
      const { data: member } = await supabase
        .from("provider_members")
        .select("member_role")
        .eq("provider_id", booking.provider_id)
        .eq("user_id", user.id)
        .eq("status", "active")
        .maybeSingle();
      const isProvider = provider?.owner_user_id === user.id ||
        (member?.member_role !== undefined && ["owner", "manager", "operator"].includes(member.member_role));
      if (!isCustomer && !isProvider && !isAdmin) {
        throw new DomainError("FORBIDDEN", "You do not have permission to modify this booking.", 403);
      }
      const bookingWriter = createSupabaseAdminClient();

      if (parsed.data.action === "accept") {
        if (!isProvider && !isAdmin) throw new DomainError("FORBIDDEN", "Only the hosting provider can accept requests.", 403);
        if (booking.status !== "pending_provider") {
          throw new DomainError("INVALID_TRANSITION", "Only pending provider requests can be accepted.", 409);
        }
        const { data: conflicts } = await supabase
          .from("bookings")
          .select("id")
          .eq("charger_id", booking.charger_id)
          .neq("id", booking.id)
          .in("status", ["pending_payment", "confirmed", "in_progress"])
          .lt("start_time", booking.end_time)
          .gt("end_time", booking.start_time)
          .limit(1);
        if (conflicts && conflicts.length > 0) {
          throw new DomainError("SLOT_CONFLICT", "Another confirmed reservation already covers this slot.", 409);
        }
        const paymentDeadline = new Date(Date.now() + 30 * 60_000).toISOString();
        const { data: updated, error } = await bookingWriter
          .from("bookings")
          .update({
            status: "pending_payment",
            payment_deadline_at: paymentDeadline,
            updated_at: new Date().toISOString(),
          })
          .eq("id", id)
          .eq("status", "pending_provider")
          .select("*")
          .single();
        if (error) throw new DomainError("ACCEPT_FAILED", "Unable to accept booking.", 500);
        await insertNotificationOnce(supabase, {
          type: "booking_accepted",
          entity_id: id,
        });
        return okJson({ booking: updated });
      }

      if (parsed.data.action === "decline") {
        if (!isProvider && !isAdmin) throw new DomainError("FORBIDDEN", "Only the hosting provider can decline requests.", 403);
        if (booking.status !== "pending_provider") {
          throw new DomainError("INVALID_TRANSITION", "Only pending provider requests can be declined.", 409);
        }
        const { data: updated, error } = await bookingWriter
          .from("bookings")
          .update({
            status: "rejected",
            dispute_reason: parsed.data.reason || null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", id)
          .eq("status", "pending_provider")
          .select("*")
          .single();
        if (error) throw new DomainError("DECLINE_FAILED", "Unable to decline booking.", 500);
        await insertNotificationOnce(supabase, {
          type: "booking_declined",
          entity_id: id,
        });
        return okJson({ booking: updated });
      }

      if (parsed.data.action === "cancel") {
        if (!["pending_provider", "pending_payment", "confirmed"].includes(booking.status)) {
          throw new DomainError("INVALID_TRANSITION", "This booking can no longer be cancelled.", 409);
        }
        const { data: updated, error } = await bookingWriter
          .from("bookings")
          .update({ status: "cancelled", updated_at: new Date().toISOString() })
          .eq("id", id)
          .in("status", ["pending_provider", "pending_payment", "confirmed"])
          .select("*")
          .maybeSingle();
        if (error || !updated) throw new DomainError("CANCEL_FAILED", "Unable to cancel booking.", 409);
        await supabase.from("booking_cancellations").insert({
          booking_id: id,
          cancelled_by_user_id: user.id,
          reason: parsed.data.reason || null,
          refundable_paise: 0,
        });
        await insertNotificationOnce(supabase, {
          type: "booking_cancelled",
          entity_id: id,
        });
        return okJson({ booking: updated });
      }

      if (parsed.data.action === "start_session") {
        if (!isProvider && !isAdmin) {
          throw new DomainError("FORBIDDEN", "Only the provider or admin can start the charging session.", 403);
        }
        if (booking.status !== "confirmed") {
          throw new DomainError("INVALID_TRANSITION", "Only confirmed bookings can start a session.", 409);
        }
        const nowIso = new Date().toISOString();
        const { data: updated, error } = await bookingWriter
          .from("bookings")
          .update({ status: "in_progress", updated_at: nowIso })
          .eq("id", id)
          .eq("status", "confirmed")
          .select("*")
          .maybeSingle();
        if (error || !updated) throw new DomainError("START_FAILED", "Unable to start charging session.", 409);
        const { data: session } = await supabase
          .from("charging_sessions")
          .upsert(
            {
              booking_id: id,
              charger_id: booking.charger_id,
              started_at: nowIso,
              meter_start_kwh: parsed.data.meterStartKwh ?? null,
              verification_source: isAdmin ? "admin_validated" : "provider_confirmed",
              confirmed_by_user_id: user.id,
              updated_at: nowIso,
            },
            { onConflict: "booking_id" }
          )
          .select("*")
          .maybeSingle();
        return okJson({ booking: updated, session });
      }

      if (parsed.data.action === "complete_session") {
        if (!isProvider && !isAdmin) {
          throw new DomainError("FORBIDDEN", "Only the provider or admin can confirm completion.", 403);
        }
        if (!["confirmed", "in_progress"].includes(booking.status)) {
          throw new DomainError("INVALID_TRANSITION", "Booking is not ready to complete.", 409);
        }
        const nowIso = new Date().toISOString();
        const { data: updated, error } = await bookingWriter
          .from("bookings")
          .update({ status: "completed", updated_at: nowIso })
          .eq("id", id)
          .in("status", ["confirmed", "in_progress"])
          .select("*")
          .maybeSingle();
        if (error || !updated) throw new DomainError("COMPLETE_FAILED", "Unable to complete session.", 409);

        // Never invent energy readings: store only explicitly supplied meter values.
        const energyDelivered =
          parsed.data.energyDeliveredKwh !== undefined
            ? parsed.data.energyDeliveredKwh
            : parsed.data.meterStartKwh !== undefined &&
              parsed.data.meterEndKwh !== undefined &&
              parsed.data.meterEndKwh >= parsed.data.meterStartKwh
            ? Math.round((parsed.data.meterEndKwh - parsed.data.meterStartKwh) * 100) / 100
            : null;

        const { data: session } = await supabase
          .from("charging_sessions")
          .upsert(
            {
              booking_id: id,
              charger_id: booking.charger_id,
              ended_at: nowIso,
              meter_end_kwh: parsed.data.meterEndKwh ?? null,
              energy_delivered_kwh: energyDelivered,
              verification_source: isAdmin ? "admin_validated" : "provider_confirmed",
              confirmed_by_user_id: user.id,
              updated_at: nowIso,
            },
            { onConflict: "booking_id" }
          )
          .select("*")
          .maybeSingle();

        await supabase
          .from("ledger_entries")
          .update({ status: "available" })
          .eq("booking_id", id)
          .eq("status", "pending");

        await insertNotificationOnce(supabase, {
          type: "booking_confirmed",
          entity_id: id,
        });
        return okJson({ booking: updated, session });
      }

      if (parsed.data.action === "dispute") {
        if (!["confirmed", "in_progress", "completed"].includes(booking.status)) {
          throw new DomainError("INVALID_TRANSITION", "Only active or completed bookings can be disputed.", 409);
        }
        const { data: updated, error } = await supabase
          .from("bookings")
          .update({
            status: "disputed",
            dispute_reason: parsed.data.reason || "Dispute opened",
            updated_at: new Date().toISOString(),
          })
          .eq("id", id)
          .in("status", ["confirmed", "in_progress", "completed"])
          .select("*")
          .maybeSingle();
        if (error || !updated) throw new DomainError("DISPUTE_FAILED", "Unable to open dispute.", 500);
        return okJson({ booking: updated });
      }

      // Never fall through from Supabase mode into the local sandbox store.
      throw new DomainError("UNSUPPORTED_ACTION", "Unsupported booking action.", 400);
    }

    const db = getSandboxDb();
    const result = await performBookingActionService({
      db,
      actor: user,
      bookingId: id,
      ...parsed.data,
    });
    logEvent("info", "booking.action.completed", request, {
      route: "/api/v1/bookings/[id]/action",
      operation: parsed.data.action,
      status: 200,
    });
    return okJson(result);
  } catch (err) {
    if (err instanceof DomainError) {
      logEvent("warn", "booking.action.rejected", request, {
        route: "/api/v1/bookings/[id]/action",
        code: err.code,
        status: err.status,
      });
      return errJson(err.code, err.message, err.status);
    }
    reportException(err, "booking.action.failed", request, {
      route: "/api/v1/bookings/[id]/action",
      code: "ACTION_FAILED",
      status: 500,
    });
    return errJson("ACTION_FAILED", "Booking action failed.", 500);
  }
}
