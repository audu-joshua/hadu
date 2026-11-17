import {
  getOrderBuyerEmail,
  getOrderReceipt,
  PaymentError,
  verifyAndSettlePayment,
} from "@/server/payments/paystack";
import {
  attemptEmailNotification,
  notifyAdminOfPaidOrder,
  sendTicketReceiptEmail,
} from "@/server/email/notifications";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return apiError(403, "ORIGIN_NOT_ALLOWED", "This request origin is not allowed.");
  }

  const body = await readBody(request);
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    !("reference" in body) ||
    typeof body.reference !== "string" ||
    !("accessToken" in body) ||
    typeof body.accessToken !== "string" ||
    body.accessToken.length < 32 ||
    body.accessToken.length > 200
  ) {
    return apiError(400, "INVALID_ORDER_ACCESS", "The order access details are invalid.");
  }

  try {
    const existingReceipt = await getOrderReceipt(
      body.reference,
      body.accessToken,
    );
    if (existingReceipt.status === "paid") {
      await sendPaidOrderEmails(
        body.reference,
        body.accessToken,
        existingReceipt,
        new URL(request.url).origin,
      );
      return Response.json({
        data: toCheckoutReceipt(existingReceipt),
        meta: { version: "v1" },
      });
    }

    const settlement = await verifyAndSettlePayment(body.reference);
    if (settlement.status === "refund_required") {
      return apiError(
        409,
        "PAYMENT_REQUIRES_SUPPORT",
        "Payment was received after the ticket hold expired. Contact support before attending.",
      );
    }

    const receipt = await getOrderReceipt(body.reference, body.accessToken);
    if (receipt.status === "paid") {
      await sendPaidOrderEmails(
        body.reference,
        body.accessToken,
        receipt,
        new URL(request.url).origin,
      );
    }
    return Response.json({
      data: toCheckoutReceipt(receipt),
      meta: { version: "v1" },
    });
  } catch (error) {
    if (error instanceof PaymentError) {
      return apiError(error.statusCode, error.code, error.message);
    }

    throw error;
  }
}

function toCheckoutReceipt(
  receipt: Awaited<ReturnType<typeof getOrderReceipt>>,
) {
  return {
    ...receipt,
    tickets: receipt.tickets.map(({ id, name, status }) => ({
      id,
      name,
      status,
    })),
  };
}

async function sendPaidOrderEmails(
  reference: string,
  accessToken: string,
  receipt: Awaited<ReturnType<typeof getOrderReceipt>>,
  origin: string,
) {
  const buyerEmail = await getOrderBuyerEmail(reference, accessToken);
  await Promise.all([
    attemptEmailNotification("ticket-receipt", () =>
      sendTicketReceiptEmail({ ...receipt, email: buyerEmail }),
    ),
    attemptEmailNotification("paid-order-admin-alert", () =>
      notifyAdminOfPaidOrder(reference, origin),
    ),
  ]);
}

async function readBody(request: Request) {
  try {
    return await request.json();
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) {
      return null;
    }
    throw error;
  }
}

function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  return origin === null || origin === new URL(request.url).origin;
}

function apiError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message }, meta: { version: "v1" } }, {
    status,
  });
}
