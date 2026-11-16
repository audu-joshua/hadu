import "server-only";

export type EmailAttachment = {
  content: string;
  content_id?: string;
  filename: string;
};

type SendHaduEmailInput = {
  attachments?: EmailAttachment[];
  html: string;
  idempotencyKey?: string;
  subject: string;
  to: string | string[];
};

export class EmailDeliveryError extends Error {
  constructor(
    message: string,
    readonly statusCode?: number,
  ) {
    super(message);
    this.name = "EmailDeliveryError";
  }
}

export async function sendHaduEmail({
  attachments,
  html,
  idempotencyKey,
  subject,
  to,
}: SendHaduEmailInput) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new EmailDeliveryError("RESEND_API_KEY is not configured.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
      ...(idempotencyKey
        ? { "Idempotency-Key": `hadu-${idempotencyKey}` }
        : {}),
    },
    body: JSON.stringify({
      from: process.env.HADU_EMAIL_FROM ?? "Hadu <hello@hadu.com.ng>",
      to,
      subject,
      html,
      ...(attachments ? { attachments } : {}),
    }),
    signal: AbortSignal.timeout(8_000),
  });

  if (!response.ok) {
    throw new EmailDeliveryError(
      `Resend rejected the email request with status ${response.status}.`,
      response.status,
    );
  }
}

export async function attemptEmailNotification(
  notification: string,
  send: () => Promise<void>,
) {
  try {
    await send();
  } catch (error) {
    console.error("Email notification delivery failed.", {
      notification,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export function escapeEmailHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character] ?? character;
  });
}

export function renderEmailLayout(title: string, content: string) {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f4f8f8;color:#0e2a47;font-family:Arial,sans-serif;">
    <div style="max-width:600px;margin:0 auto;padding:32px 18px;">
      <div style="padding:24px;border-radius:18px;background:#ffffff;">
        <p style="margin:0 0 24px;color:#0f6b6b;font-size:23px;font-weight:800;">hadu<span style="color:#f2b33d;">.</span></p>
        <h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;">${escapeEmailHtml(title)}</h1>
        ${content}
      </div>
      <p style="margin:20px 0 0;color:#4d6478;font-size:12px;line-height:1.6;">Discover. Connect. Create. · hadu.com.ng</p>
    </div>
  </body>
</html>`;
}
