import "server-only";
import { eq } from "drizzle-orm";
import QRCode from "qrcode";
import {
  escapeEmailHtml,
  renderEmailLayout,
  sendHaduEmail,
} from "@/server/email/resend";
import { getDatabase } from "@/server/db";
import { events, orders, organizers } from "@/server/db/schema";

export { attemptEmailNotification } from "@/server/email/resend";

const adminEmail = () =>
  process.env.ADMIN_NOTIFICATION_EMAIL?.trim() || "hello@hadu.com.ng";

export async function sendWelcomeEmail(
  email: string,
  name: string | undefined,
  userId: string,
) {
  const appUrl = getPublicAppUrl();
  const greeting = name?.trim()
    ? `Hi ${escapeEmailHtml(name.trim())},`
    : "Welcome!";
  const content = `<p style="color:#4d6478;line-height:1.7;">${greeting}</p>
    <p style="color:#4d6478;line-height:1.7;">Your hadu. account is ready. Discover local events, keep your tickets together, and manage events from one place.</p>
    <p style="color:#4d6478;line-height:1.7;">If you plan to host events, your Dashboard will remind you to add an organizer phone number and verify your bank payout details. If you have not created an organizer workspace yet, start an event and we will set it up for you.</p>
    <p style="margin:24px 0;"><a href="${appUrl}/dashboard" style="display:inline-block;padding:13px 20px;border-radius:999px;background:#0f6b6b;color:#fff;font-weight:700;">Open your dashboard</a></p>
    <p style="color:#4d6478;line-height:1.7;">Ready to discover something new? <a href="${appUrl}/events" style="color:#0f6b6b;font-weight:700;">Explore events</a>.</p>`;

  await sendHaduEmail({
    to: email,
    subject: "Welcome to hadu.",
    html: renderEmailLayout("Welcome to hadu.", content),
    idempotencyKey: `welcome-${userId}`,
  });
}

export async function sendAuthOtpEmail(input: {
  email: string;
  eventId: string;
  name?: string;
  otpCode: string;
  otpType: string;
}) {
  const details = {
    "email-verification": {
      subject: "Verify your hadu. email",
      title: "Verify your email",
      intro: "Enter this code to verify your email address:",
    },
    "forget-password": {
      subject: "Reset your hadu. password",
      title: "Reset your password",
      intro: "Enter this code to reset your hadu. password:",
    },
    "change-email": {
      subject: "Confirm your new hadu. email",
      title: "Confirm your new email",
      intro: "Enter this code to confirm your new email address:",
    },
    "sign-in": {
      subject: "Your hadu. sign-in code",
      title: "Your sign-in code",
      intro: "Enter this code to continue signing in:",
    },
  }[input.otpType];

  if (!details || !/^\d{6}$/.test(input.otpCode)) {
    throw new Error("The auth email webhook payload is invalid.");
  }

  const greeting = input.name?.trim()
    ? `Hi ${escapeEmailHtml(input.name.trim())},`
    : "Hello,";
  const content = `<p style="color:#4d6478;line-height:1.7;">${greeting}</p>
    <p style="color:#4d6478;line-height:1.7;">${details.intro}</p>
    <p style="margin:24px 0;padding:18px;border-radius:12px;background:#f4f8f8;color:#0e2a47;font-size:30px;font-weight:800;letter-spacing:8px;text-align:center;">${input.otpCode}</p>
    <p style="color:#4d6478;font-size:13px;line-height:1.7;">If you did not request this code, you can ignore this email.</p>`;

  await sendHaduEmail({
    to: input.email,
    subject: details.subject,
    html: renderEmailLayout(details.title, content),
    idempotencyKey: `auth-otp-${input.eventId}`,
  });
}

export async function sendOrganizerPayoutOtpEmail(input: {
  email: string;
  name: string;
  organizerName: string;
  bankName: string;
  accountLastFour: string;
  code: string;
  challengeId: string;
}) {
  if (!/^\d{6}$/.test(input.code)) {
    throw new Error("The payout verification code is invalid.");
  }

  const greeting = input.name.trim()
    ? `Hi ${escapeEmailHtml(input.name.trim())},`
    : "Hello,";
  const content = `<p style="color:#4d6478;line-height:1.7;">${greeting}</p>
    <p style="color:#4d6478;line-height:1.7;">Use this code to confirm the payout account change for <strong>${escapeEmailHtml(input.organizerName)}</strong>.</p>
    <p style="margin:24px 0;padding:18px;border-radius:12px;background:#f4f8f8;color:#0e2a47;font-size:30px;font-weight:800;letter-spacing:8px;text-align:center;">${input.code}</p>
    <p style="color:#4d6478;line-height:1.7;">Requested account: ${escapeEmailHtml(input.bankName)} ending in ${escapeEmailHtml(input.accountLastFour)}.</p>
    <p style="color:#4d6478;font-size:13px;line-height:1.7;">This code expires in 10 minutes. If you did not request this change, ignore this email and secure your account.</p>`;

  await sendHaduEmail({
    to: input.email,
    subject: "Confirm your Hadu payout account",
    html: renderEmailLayout("Confirm your payout account", content),
    idempotencyKey: `organizer-payout-${input.challengeId}`,
  });
}

export async function sendTicketReceiptEmail(input: {
  email: string;
  event: string;
  eventSlug: string;
  reference: string;
  subtotalKobo: number;
  tickets: Array<{
    id: string;
    name: string;
    qrToken: string | null;
  }>;
  totalKobo: number;
}) {
  const attachments: Array<{
    content: string;
    content_id: string;
    filename: string;
  }> = [];
  const ticketHtmlParts: string[] = [];
  for (const [index, ticket] of input.tickets.entries()) {
    if (!ticket.qrToken) {
      continue;
    }

    const contentId = `hadu-ticket-${index}@hadu.com.ng`;
    const png = await QRCode.toBuffer(ticket.qrToken, {
      type: "png",
      width: 190,
      margin: 1,
    });
    attachments.push({
      filename: `ticket-${index + 1}.png`,
      content: png.toString("base64"),
      content_id: contentId,
    });
    ticketHtmlParts.push(
      `<div style="margin:18px 0;padding:18px;border:1px solid #d5e2e2;border-radius:12px;">
        <h2 style="margin:0 0 12px;font-size:17px;">${escapeEmailHtml(ticket.name)} · Ticket ${index + 1}</h2>
        <img src="cid:${contentId}" width="190" height="190" alt="QR code for ${escapeEmailHtml(ticket.name)}" />
        <p style="color:#4d6478;font-size:12px;line-height:1.5;overflow-wrap:anywhere;">Ticket code: ${escapeEmailHtml(ticket.qrToken)}</p>
      </div>`,
    );
  }
  const ticketHtml = ticketHtmlParts.join("");

  const amount = new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(input.totalKobo / 100);
  const eventUrl = `${getPublicAppUrl()}/events/${encodeURIComponent(input.eventSlug)}`;
  const content = `<p style="color:#4d6478;line-height:1.7;">Your payment is confirmed. Keep the QR code for each ticket ready at the event entrance.</p>
    <p style="color:#4d6478;line-height:1.7;"><strong>${escapeEmailHtml(input.event)}</strong><br />Order ${escapeEmailHtml(input.reference)} · Paid ${amount}</p>
    ${ticketHtml}
    <p style="margin:24px 0;"><a href="${eventUrl}" style="display:inline-block;padding:13px 20px;border-radius:999px;background:#0f6b6b;color:#fff;font-weight:700;">View event details</a></p>`;

  await sendHaduEmail({
    to: input.email,
    subject: `Your tickets for ${input.event}`,
    html: renderEmailLayout("Your tickets are ready.", content),
    attachments,
    idempotencyKey: `ticket-receipt-${input.reference}`,
  });
}

export async function sendTeamInvitationEmail(input: {
  email: string;
  event: string;
  expiresAt: Date;
  invitationToken: string;
  invitedByName: string;
  appUrl?: string;
}) {
  const expires = new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  }).format(input.expiresAt);
  const acceptUrl = new URL(
    `/dashboard/team/accept/${encodeURIComponent(input.invitationToken)}`,
    `${input.appUrl ?? getPublicAppUrl()}/`,
  ).toString();
  const content = `<p style="color:#4d6478;line-height:1.7;">${escapeEmailHtml(input.invitedByName)} invited you to help check guests into <strong>${escapeEmailHtml(input.event)}</strong>.</p>
    <p style="color:#4d6478;line-height:1.7;">This link grants check-in access for this event only. It expires ${escapeEmailHtml(expires)}.</p>
    <p style="margin:24px 0;"><a href="${escapeEmailHtml(acceptUrl)}" style="display:inline-block;padding:13px 20px;border-radius:999px;background:#0f6b6b;color:#fff;font-weight:700;">Accept invitation</a></p>
    <p style="color:#4d6478;font-size:12px;line-height:1.7;">Tap this unique link to open the event scanner. No account or password is needed.</p>`;

  await sendHaduEmail({
    to: input.email,
    subject: `You're invited to check in guests for ${input.event}`,
    html: renderEmailLayout("Event team invitation", content),
    idempotencyKey: `team-invite-${input.invitationToken}`,
  });
}

export async function notifyAdminOfEventSubmission(input: {
  eventId: string;
  organizerName: string;
  origin: string;
  title: string;
}) {
  const adminUrl = `${getPublicAppUrl(input.origin)}/admin/events/${encodeURIComponent(input.eventId)}`;
  const content = `<p style="color:#4d6478;line-height:1.7;">${escapeEmailHtml(input.title)} from ${escapeEmailHtml(input.organizerName)} is awaiting review.</p>
    <p style="margin:24px 0;"><a href="${adminUrl}" style="display:inline-block;padding:13px 20px;border-radius:999px;background:#0f6b6b;color:#fff;font-weight:700;">Review submission</a></p>`;

  await sendHaduEmail({
    to: adminEmail(),
    subject: `New event submission: ${input.title}`,
    html: renderEmailLayout("A new event is ready for review.", content),
    idempotencyKey: `event-submission-${input.eventId}`,
  });
}

export async function notifyOrganizerOfEventSubmission(input: {
  email: string;
  eventId: string;
  title: string;
}) {
  const content = `<p style="color:#4d6478;line-height:1.7;">${escapeEmailHtml(input.title)} has been submitted and is now waiting for hadu. review.</p>
    <p style="color:#4d6478;line-height:1.7;">We’ll email you again when a decision is made.</p>`;

  await sendHaduEmail({
    to: input.email,
    subject: `We received ${input.title}`,
    html: renderEmailLayout("Your event is under review.", content),
    idempotencyKey: `organizer-event-submission-${input.eventId}`,
  });
}

export async function notifyOrganizerOfEventReview(input: {
  decision: string;
  email: string;
  eventId: string;
  eventSlug: string;
  note: string | null;
  title: string;
}) {
  const decisionCopy = {
    published: "has been approved and is now published",
    changes_requested: "needs changes before it can be approved",
    rejected: "was not approved",
  }[input.decision];
  if (!decisionCopy) {
    throw new Error("The event review decision is not supported.");
  }

  const note = input.note
    ? `<p style="color:#4d6478;line-height:1.7;"><strong>Review note:</strong> ${escapeEmailHtml(input.note)}</p>`
    : "";
  const eventLink = input.decision === "published"
    ? `<p style="margin:24px 0;"><a href="${escapeEmailHtml(`${getPublicAppUrl()}/events/${encodeURIComponent(input.eventSlug)}`)}" style="display:inline-block;padding:13px 20px;border-radius:999px;background:#0f6b6b;color:#fff;font-weight:700;">View event here</a></p>`
    : "";
  const content = `<p style="color:#4d6478;line-height:1.7;">${escapeEmailHtml(input.title)} ${decisionCopy}.</p>${note}${eventLink}`;

  await sendHaduEmail({
    to: input.email,
    subject: `An update on ${input.title}`,
    html: renderEmailLayout("Your event review is complete.", content),
    idempotencyKey: `event-review-${input.eventId}-${input.decision}`,
  });
}

export async function notifyOrganizerOfVerification(input: {
  decision: string;
  email: string;
  note: string | null;
  organizerId: string;
  organizerName: string;
}) {
  const decisionCopy = {
    verified: "is verified and can now publish eligible events",
    changes_requested: "needs more information before it can be verified",
    rejected: "was not approved for verification",
  }[input.decision];
  if (!decisionCopy) {
    throw new Error("The organizer review decision is not supported.");
  }

  const note = input.note
    ? `<p style="color:#4d6478;line-height:1.7;"><strong>Review note:</strong> ${escapeEmailHtml(input.note)}</p>`
    : "";
  const content = `<p style="color:#4d6478;line-height:1.7;">${escapeEmailHtml(input.organizerName)} ${decisionCopy}.</p>${note}`;

  await sendHaduEmail({
    to: input.email,
    subject: "An update on your organizer profile",
    html: renderEmailLayout("Your organizer review is complete.", content),
    idempotencyKey: `organizer-review-${input.organizerId}-${input.decision}`,
  });
}

export async function notifyAdminOfPaidOrder(reference: string, origin: string) {
  const [order] = await getDatabase()
    .select({
      reference: orders.reference,
      buyerName: orders.buyerName,
      totalKobo: orders.totalKobo,
      status: orders.status,
      eventId: events.id,
      eventTitle: events.title,
      organizerName: organizers.displayName,
    })
    .from(orders)
    .innerJoin(events, eq(events.id, orders.eventId))
    .innerJoin(organizers, eq(organizers.id, events.organizerId))
    .where(eq(orders.reference, reference))
    .limit(1);

  if (!order || order.status !== "paid" || order.totalKobo === 0) {
    return;
  }

  const amount = new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(order.totalKobo / 100);
  const adminUrl = `${getPublicAppUrl(origin)}/admin/events/${encodeURIComponent(order.eventId)}`;
  const content = `<p style="color:#4d6478;line-height:1.7;">A payment of <strong>${amount}</strong> was confirmed for ${escapeEmailHtml(order.eventTitle)}.</p>
    <p style="color:#4d6478;line-height:1.7;">Buyer: ${escapeEmailHtml(order.buyerName)}<br />Organizer: ${escapeEmailHtml(order.organizerName)}<br />Reference: ${escapeEmailHtml(order.reference)}</p>
    <p style="margin:24px 0;"><a href="${adminUrl}" style="display:inline-block;padding:13px 20px;border-radius:999px;background:#0f6b6b;color:#fff;font-weight:700;">View event report</a></p>`;

  await sendHaduEmail({
    to: adminEmail(),
    subject: `Paid order for ${order.eventTitle}`,
    html: renderEmailLayout("A ticket order has been paid.", content),
    idempotencyKey: `paid-order-${order.reference}`,
  });
}

export async function getOrganizerEventContacts(organizerId: string) {
  return getDatabase()
    .select({
      id: events.id,
      title: events.title,
      contactEmail: events.contactEmail,
    })
    .from(events)
    .where(eq(events.organizerId, organizerId));
}

function getPublicAppUrl(fallback = "https://hadu.com.ng") {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const url = configuredUrl || fallback;
  return url.replace(/\/+$/, "");
}
