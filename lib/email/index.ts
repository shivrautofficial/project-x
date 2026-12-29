import { isEmailConfigured } from "@/lib/env";

export interface OutgoingEmail {
  to: string;
  subject: string;
  body: string;
  html?: string;
}

export interface EmailSendResult {
  deliveryStatus: "queued" | "skipped" | "failed";
  provider: "resend" | "none";
}

/**
 * Returns queued only when the provider accepts the request; acceptance is not
 * proof of inbox delivery. A durable retry queue and provider event webhook are
 * deployment prerequisites, not simulated here.
 */
export async function sendEmailSafe(email: OutgoingEmail): Promise<EmailSendResult> {
  if (!isEmailConfigured()) {
    return { deliveryStatus: "skipped", provider: "none" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: email.to,
        subject: email.subject,
        text: email.body,
        ...(email.html ? { html: email.html } : {}),
      }),
    });

    if (!res.ok) {
      return { deliveryStatus: "failed", provider: "resend" };
    }
    return { deliveryStatus: "queued", provider: "resend" };
  } catch {
    return { deliveryStatus: "failed", provider: "resend" };
  }
}
