import { isEmailConfigured } from "@/lib/env";

export interface OutgoingEmail {
  to: string;
  subject: string;
  body: string;
}

export interface EmailSendResult {
  deliveryStatus: "delivered" | "queued" | "skipped";
  provider: "resend" | "none";
}

/**
 * Decoupled email delivery adapter. Failures or missing configuration NEVER
 * throw into core booking or payment transactions.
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
        from: process.env.EMAIL_FROM || "URJA <no-reply@urja.example>",
        to: email.to,
        subject: email.subject,
        text: email.body,
      }),
    });

    if (!res.ok) {
      return { deliveryStatus: "queued", provider: "resend" };
    }
    return { deliveryStatus: "delivered", provider: "resend" };
  } catch {
    return { deliveryStatus: "queued", provider: "resend" };
  }
}
