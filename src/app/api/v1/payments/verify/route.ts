import {
  getOrderReceipt,
  PaymentError,
  verifyAndSettlePayment,
} from "@/server/payments/paystack";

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
      return Response.json({
        data: existingReceipt,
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
    return Response.json({ data: receipt, meta: { version: "v1" } });
  } catch (error) {
    if (error instanceof PaymentError) {
      return apiError(error.statusCode, error.code, error.message);
    }

    throw error;
  }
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
