import {
  parsePaystackWebhook,
  PaymentError,
  verifyAndSettlePayment,
  verifyPaystackWebhookSignature,
} from "@/server/payments/paystack";
import {
  attemptEmailNotification,
  notifyAdminOfPaidOrder,
} from "@/server/email/notifications";

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (rawBody.length > 1_000_000) {
    return Response.json({ error: "Webhook payload is too large." }, { status: 413 });
  }

  try {
    if (
      !verifyPaystackWebhookSignature(
        rawBody,
        request.headers.get("x-paystack-signature"),
      )
    ) {
      return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
    }
  } catch (error) {
    if (error instanceof PaymentError) {
      return Response.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }
    throw error;
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ error: "Invalid webhook JSON." }, { status: 400 });
    }
    throw error;
  }

  const webhook = parsePaystackWebhook(payload);
  if (!webhook) {
    return Response.json({ received: true });
  }

  try {
    const settlement = await verifyAndSettlePayment(webhook.reference);
    if (settlement.status === "paid") {
      await attemptEmailNotification("paid-order-admin-alert", () =>
        notifyAdminOfPaidOrder(
          webhook.reference,
          process.env.NEXT_PUBLIC_APP_URL ?? "https://hadu.com.ng",
        ),
      );
    }
    return Response.json({ received: true });
  } catch (error) {
    if (error instanceof PaymentError) {
      return Response.json(
        { error: error.message },
        { status: error.statusCode >= 500 ? 503 : 200 },
      );
    }
    throw error;
  }
}
