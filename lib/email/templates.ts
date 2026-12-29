export type TransactionalEmailInput =
  | {
      kind: "booking_confirmation" | "manual_booking_request";
      to: string;
      reference: string;
      stationName: string;
      bookingTime: string;
    }
  | {
      kind: "booking_decision";
      to: string;
      reference: string;
      stationName: string;
      decision: "accepted" | "rejected";
    }
  | {
      kind: "cancellation";
      to: string;
      reference: string;
      stationName: string;
    }
  | {
      kind: "payment_update";
      to: string;
      reference: string;
      status: "successful" | "failed" | "refunded";
    };

export interface RenderedTransactionalEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function content(input: TransactionalEmailInput): { subject: string; text: string } {
  switch (input.kind) {
    case "booking_confirmation":
      return {
        subject: `Booking confirmed: ${input.reference}`,
        text: `Your booking ${input.reference} at ${input.stationName} is confirmed for ${input.bookingTime}.`,
      };
    case "manual_booking_request":
      return {
        subject: `Booking request received: ${input.reference}`,
        text: `Your request for ${input.stationName} (${input.reference}) is waiting for provider review. Requested time: ${input.bookingTime}.`,
      };
    case "booking_decision":
      return {
        subject: `Booking ${input.decision}: ${input.reference}`,
        text: `Your booking request for ${input.stationName} (${input.reference}) was ${input.decision}.`,
      };
    case "cancellation":
      return {
        subject: `Booking cancelled: ${input.reference}`,
        text: `Booking ${input.reference} at ${input.stationName} was cancelled. Review the booking page for its current refund status.`,
      };
    case "payment_update":
      return {
        subject: `Payment ${input.status}: ${input.reference}`,
        text: `Payment for booking ${input.reference} is ${input.status}.`,
      };
  }
}

export function renderTransactionalEmail(
  input: TransactionalEmailInput
): RenderedTransactionalEmail {
  const { subject, text } = content(input);
  const safeSubject = escapeHtml(subject);
  const safeText = escapeHtml(text);
  return {
    to: input.to,
    subject,
    text,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#17221e;max-width:560px;margin:0 auto;padding:24px"><h1 style="font-size:22px">${safeSubject}</h1><p>${safeText}</p><p style="font-size:12px;color:#66736d">View current details in your URJA account.</p></div>`,
  };
}
