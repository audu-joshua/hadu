import "server-only";
import { PLATFORM_FEE_PERCENT } from "@/features/pricing/pricing-model";
import {
  getPaystackSecret,
  PaymentError,
  readPaystackResponse,
} from "@/server/payments/paystack";

export type PaystackBank = {
  name: string;
  code: string;
};

export async function getNigerianPaystackBanks(): Promise<PaystackBank[]> {
  const response = await fetch(
    "https://api.paystack.co/bank?country=nigeria&currency=NGN&perPage=100",
    {
      headers: { authorization: `Bearer ${getPaystackSecret()}` },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    },
  );
  const payload = await readPaystackResponse(response);
  if (!Array.isArray(payload.data)) {
    throw new PaymentError(
      502,
      "PAYMENT_PROVIDER_ERROR",
      "Paystack did not return a valid bank list.",
    );
  }

  const banks = payload.data.flatMap((bank): PaystackBank[] => {
    if (
      typeof bank === "object" &&
      bank !== null &&
      "name" in bank &&
      typeof bank.name === "string" &&
      "code" in bank &&
      typeof bank.code === "string" &&
      (!("type" in bank) || bank.type === "nuban")
    ) {
      return [{ name: bank.name, code: bank.code }];
    }

    return [];
  });

  if (banks.length === 0) {
    throw new PaymentError(
      502,
      "PAYMENT_PROVIDER_ERROR",
      "Paystack did not return any supported Nigerian banks.",
    );
  }

  const uniqueBanks = new Map<string, PaystackBank>();
  for (const bank of banks.sort((left, right) => left.name.localeCompare(right.name))) {
    if (!uniqueBanks.has(bank.code)) {
      uniqueBanks.set(bank.code, bank);
    }
  }

  return [...uniqueBanks.values()];
}

export async function resolvePaystackBankAccount(
  accountNumber: string,
  bankCode: string,
) {
  const params = new URLSearchParams({
    account_number: accountNumber,
    bank_code: bankCode,
  });
  const response = await fetch(
    `https://api.paystack.co/bank/resolve?${params}`,
    {
      headers: { authorization: `Bearer ${getPaystackSecret()}` },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    },
  );
  const payload = await readPaystackResponse(response);
  if (
    typeof payload.data !== "object" ||
    payload.data === null ||
    !("account_name" in payload.data) ||
    typeof payload.data.account_name !== "string" ||
    !("account_number" in payload.data) ||
    typeof payload.data.account_number !== "string" ||
    payload.data.account_number !== accountNumber
  ) {
    throw new PaymentError(
      422,
      "BANK_ACCOUNT_NOT_RESOLVED",
      "Paystack could not verify that bank account. Check the bank and account number.",
    );
  }

  return { accountName: payload.data.account_name.trim() };
}

export async function upsertPaystackSubaccount(input: {
  existingCode: string | null;
  organizerName: string;
  accountNumber: string;
  bankCode: string;
  contactEmail: string;
  contactName: string;
  contactPhone: string | null;
}) {
  const path = input.existingCode
    ? `/subaccount/${encodeURIComponent(input.existingCode)}`
    : "/subaccount";
  const response = await fetch(`https://api.paystack.co${path}`, {
    method: input.existingCode ? "PUT" : "POST",
    headers: {
      authorization: `Bearer ${getPaystackSecret()}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      business_name: input.organizerName,
      settlement_bank: input.bankCode,
      account_number: input.accountNumber,
      percentage_charge: (100 - PLATFORM_FEE_PERCENT) / 100,
      primary_contact_email: input.contactEmail,
      primary_contact_name: input.contactName,
      ...(input.contactPhone
        ? { primary_contact_phone: input.contactPhone }
        : {}),
    }),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  const payload = await readPaystackResponse(response);
  if (
    typeof payload.data !== "object" ||
    payload.data === null ||
    !("subaccount_code" in payload.data) ||
    typeof payload.data.subaccount_code !== "string" ||
    !/^ACCT_[A-Za-z0-9_-]{4,75}$/.test(payload.data.subaccount_code)
  ) {
    throw new PaymentError(
      502,
      "PAYMENT_PROVIDER_ERROR",
      "Paystack did not confirm the organizer payout account.",
    );
  }

  return payload.data.subaccount_code;
}
