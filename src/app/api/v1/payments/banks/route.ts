import { PaymentError } from "@/server/payments/paystack";
import { getNigerianPaystackBanks } from "@/server/payments/paystack-payout";

export async function GET() {
  try {
    const banks = await getNigerianPaystackBanks();
    return Response.json({ data: banks, meta: { version: "v1" } });
  } catch (error) {
    if (error instanceof PaymentError) {
      return Response.json(
        {
          error: { code: error.code, message: error.message },
          meta: { version: "v1" },
        },
        { status: error.statusCode },
      );
    }

    throw error;
  }
}
