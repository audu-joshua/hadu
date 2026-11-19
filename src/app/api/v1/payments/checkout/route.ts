import {
  PaymentError,
  parseCheckoutInput,
  startCheckout,
} from "@/server/payments/paystack";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return apiError(403, "ORIGIN_NOT_ALLOWED", "This request origin is not allowed.");
  }

  const body = await readBody(request);
  if (!body) {
    return apiError(400, "INVALID_CHECKOUT", "Provide valid buyer and ticket details.");
  }

  const input = parseCheckoutInput(body);
  if (!input) {
    return apiError(400, "INVALID_CHECKOUT", "Check the selected tickets and buyer details.");
  }

  try {
    return Response.json({
      data: await startCheckout(input, new URL(request.url).origin),
      meta: { version: "v1" },
    });
  } catch (error) {
    if (error instanceof PaymentError) {
      return apiError(error.statusCode, error.code, error.message);
    }

    console.error("Checkout request failed unexpectedly.", {
      requestId: request.headers.get("x-vercel-id"),
      errorName: error instanceof Error ? error.name : "UnknownError",
      errorMessage:
        error instanceof Error ? error.message : "Non-Error value thrown.",
      errorCode:
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        typeof error.code === "string"
          ? error.code
          : null,
    });
    return apiError(
      500,
      "CHECKOUT_FAILED",
      "We could not start checkout. Please try again.",
    );
  }
}

async function readBody(request: Request) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > 32_000) {
    return null;
  }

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
