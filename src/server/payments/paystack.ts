import "server-only";
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { and, asc, eq, inArray, lte, sql } from "drizzle-orm";
import { normalizeNigerianPhoneNumber } from "@/features/events/contact-validation";
import { calculatePlatformFeeKobo } from "@/features/pricing/pricing-model";
import { getDatabase, getTransactionalDatabase } from "@/server/db";
import {
  createTicketQrToken,
  hashSecureToken,
} from "@/server/payments/ticket-tokens";
import {
  getPaystackMode,
  isPaystackSecretForMode,
  isPaystackSubaccountReady,
} from "@/server/payments/paystack-mode";
import {
  events,
  orderItems,
  orders,
  organizers,
  payments,
  ticketTypes,
  tickets,
} from "@/server/db/schema";

const ORDER_HOLD_MINUTES = 15;
const MAX_ORDER_LINES = 10;
type PaymentTransaction = Parameters<
  Parameters<ReturnType<typeof getTransactionalDatabase>["transaction"]>[0]
>[0];

export type CheckoutInput = {
  eventId: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  items: Array<{ ticketTypeId: string; quantity: number }>;
};

type PaystackTransaction = {
  id: string;
  reference: string;
  status: string;
  amount: number;
  currency: string;
  feesKobo: number | null;
};

type CheckoutOrder = {
  id: string;
  totalKobo: number;
  freeOrder: boolean;
  subaccountCode: string;
  transactionChargeKobo: number;
};

export class PaymentError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "PaymentError";
  }
}

export function parseCheckoutInput(value: unknown): CheckoutInput | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const buyerPhone = normalizeNigerianPhoneNumber(record.buyerPhone);
  if (
    typeof record.eventId !== "string" ||
    !isUuid(record.eventId) ||
    typeof record.buyerName !== "string" ||
    record.buyerName.trim().length < 2 ||
    record.buyerName.trim().length > 160 ||
    typeof record.buyerEmail !== "string" ||
    record.buyerEmail.trim().length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.buyerEmail.trim()) ||
    !buyerPhone ||
    !Array.isArray(record.items) ||
    record.items.length < 1 ||
    record.items.length > MAX_ORDER_LINES
  ) {
    return null;
  }

  const items: CheckoutInput["items"] = [];
  const ticketTypeIds = new Set<string>();
  for (const value of record.items) {
    if (
      typeof value !== "object" ||
      value === null ||
      Array.isArray(value) ||
      !("ticketTypeId" in value) ||
      typeof value.ticketTypeId !== "string" ||
      !isUuid(value.ticketTypeId) ||
      !("quantity" in value) ||
      typeof value.quantity !== "number" ||
      !Number.isSafeInteger(value.quantity) ||
      value.quantity < 1 ||
      value.quantity > 100 ||
      ticketTypeIds.has(value.ticketTypeId)
    ) {
      return null;
    }

    ticketTypeIds.add(value.ticketTypeId);
    items.push({ ticketTypeId: value.ticketTypeId, quantity: value.quantity });
  }

  return {
    eventId: record.eventId,
    buyerName: record.buyerName.trim(),
    buyerEmail: record.buyerEmail.trim().toLowerCase(),
    buyerPhone,
    items,
  };
}

export async function startCheckout(input: CheckoutInput, appOrigin: string) {
  const database = getTransactionalDatabase();
  const paystackMode = getPaystackMode(process.env.VERCEL_ENV);
  const accessToken = randomBytes(32).toString("base64url");
  const reference = `hadu_${randomUUID().replaceAll("-", "")}`;
  const now = new Date();
  const holdExpiresAt = new Date(now.getTime() + ORDER_HOLD_MINUTES * 60_000);

  const order = await database.transaction<CheckoutOrder>(async (transaction) => {
    await releaseExpiredOrders(transaction, now);

    const [event] = await transaction
      .select({
        id: events.id,
        status: events.status,
        isDemo: events.isDemo,
        startsAt: events.startsAt,
        organizerStatus: organizers.status,
        subaccountCode: organizers.paystackSubaccountCode,
        subaccountMode: organizers.paystackSubaccountMode,
      })
      .from(events)
      .innerJoin(organizers, eq(organizers.id, events.organizerId))
      .where(eq(events.id, input.eventId))
      .limit(1);

    if (
      !event ||
      event.status !== "published" ||
      event.organizerStatus !== "verified" ||
      event.isDemo ||
      event.startsAt <= now
    ) {
      throw new PaymentError(
        404,
        "EVENT_NOT_AVAILABLE",
        "This event is not available for ticket purchase.",
      );
    }

    const subaccountCode = isPaystackSubaccountReady(
      event.subaccountCode,
      event.subaccountMode,
      paystackMode,
    )
      ? event.subaccountCode
      : null;

    const requestedIds = input.items.map(({ ticketTypeId }) => ticketTypeId);
    const ticketRows = await transaction
      .select({
        id: ticketTypes.id,
        name: ticketTypes.name,
        priceNgn: ticketTypes.priceNgn,
        quantity: ticketTypes.quantity,
        soldQuantity: ticketTypes.soldQuantity,
        reservedQuantity: ticketTypes.reservedQuantity,
        salesStartAt: ticketTypes.salesStartAt,
        salesEndAt: ticketTypes.salesEndAt,
        minPerOrder: ticketTypes.minPerOrder,
        maxPerOrder: ticketTypes.maxPerOrder,
        eventId: ticketTypes.eventId,
      })
      .from(ticketTypes)
      .where(inArray(ticketTypes.id, requestedIds))
      .orderBy(asc(ticketTypes.id))
      .for("update");

    if (ticketRows.length !== input.items.length) {
      throw new PaymentError(
        400,
        "INVALID_TICKET_TYPE",
        "One or more selected tickets are no longer available.",
      );
    }

    const items = input.items.map((requested) => {
      const ticket = ticketRows.find((candidate) => candidate.id === requested.ticketTypeId);
      if (!ticket || ticket.eventId !== event.id) {
        throw new PaymentError(
          400,
          "INVALID_TICKET_TYPE",
          "One or more selected tickets do not belong to this event.",
        );
      }

      if (
        requested.quantity < ticket.minPerOrder ||
        requested.quantity > ticket.maxPerOrder
      ) {
        throw new PaymentError(
          400,
          "INVALID_TICKET_QUANTITY",
          `Choose between ${ticket.minPerOrder} and ${ticket.maxPerOrder} ${ticket.name} tickets.`,
        );
      }

      if (
        (ticket.salesStartAt && ticket.salesStartAt > now) ||
        (ticket.salesEndAt && ticket.salesEndAt <= now)
      ) {
        throw new PaymentError(
          409,
          "TICKET_SALES_CLOSED",
          `${ticket.name} tickets are not on sale right now.`,
        );
      }

      const available =
        ticket.quantity - ticket.soldQuantity - ticket.reservedQuantity;
      if (requested.quantity > available) {
        throw new PaymentError(
          409,
          "TICKET_SOLD_OUT",
          `${ticket.name} does not have enough tickets remaining.`,
        );
      }

      return { ...requested, ticket };
    });

    const subtotalKobo = items.reduce(
      (total, item) => total + item.ticket.priceNgn * item.quantity * 100,
      0,
    );
    const paidTicketsSelected = items.some((item) => item.ticket.priceNgn > 0);
    if (paidTicketsSelected && !subaccountCode) {
      throw new PaymentError(
        409,
        "PAYOUT_NOT_CONFIGURED",
        "Paid ticket checkout is not available yet. Please contact the organizer.",
      );
    }

    const haduFeeKobo = calculatePlatformFeeKobo(subtotalKobo);
    const totalKobo = subtotalKobo;
    if (
      !Number.isSafeInteger(totalKobo) ||
      totalKobo > 2_147_483_647
    ) {
      throw new PaymentError(
        400,
        "ORDER_TOTAL_TOO_LARGE",
        "The selected tickets exceed the maximum supported checkout total.",
      );
    }

    const freeOrder = subtotalKobo === 0;
    const [createdOrder] = await transaction
      .insert(orders)
      .values({
        reference,
        eventId: event.id,
        buyerName: input.buyerName,
        buyerEmail: input.buyerEmail,
        buyerPhone: input.buyerPhone,
        status: freeOrder ? "paid" : "pending",
        subtotalKobo,
        haduFeeKobo,
        totalKobo,
        accessTokenHash: hashSecureToken(accessToken),
        holdExpiresAt,
      })
      .returning({ id: orders.id });

    const createdItems = await transaction
      .insert(orderItems)
      .values(
        items.map((item) => ({
          orderId: createdOrder.id,
          ticketTypeId: item.ticket.id,
          ticketName: item.ticket.name,
          unitPriceNgn: item.ticket.priceNgn,
          quantity: item.quantity,
        })),
      )
      .returning({
        id: orderItems.id,
        ticketTypeId: orderItems.ticketTypeId,
        quantity: orderItems.quantity,
      });

    for (const item of items) {
      await transaction
        .update(ticketTypes)
        .set({
          soldQuantity: freeOrder
            ? sql`${ticketTypes.soldQuantity} + ${item.quantity}`
            : ticketTypes.soldQuantity,
          reservedQuantity: freeOrder
            ? ticketTypes.reservedQuantity
            : sql`${ticketTypes.reservedQuantity} + ${item.quantity}`,
          updatedAt: now,
        })
        .where(eq(ticketTypes.id, item.ticket.id));
    }

    const issuedTickets = createdItems.flatMap((item) =>
      Array.from({ length: item.quantity }, () => {
        const id = randomUUID();
        return {
          id,
          orderId: createdOrder.id,
          orderItemId: item.id,
          eventId: event.id,
          ticketTypeId: item.ticketTypeId,
          tokenHash: hashSecureToken(createTicketQrToken(accessToken, id)),
          status: freeOrder ? ("valid" as const) : ("pending" as const),
        };
      }),
    );
    await transaction.insert(tickets).values(issuedTickets);

    if (!freeOrder) {
      await transaction.insert(payments).values({
        orderId: createdOrder.id,
        reference,
        amountKobo: totalKobo,
      });
    }

    return {
      id: createdOrder.id,
      totalKobo,
      freeOrder,
      subaccountCode: subaccountCode ?? "",
      transactionChargeKobo: haduFeeKobo,
    };
  });

  if (order.freeOrder) {
    return {
      reference,
      accessToken,
      authorizationUrl: null,
      status: "paid" as const,
    };
  }

  try {
    const authorizationUrl = await initializePaystack({
      amountKobo: order.totalKobo,
      email: input.buyerEmail,
      reference,
      callbackUrl: new URL("/checkout/return", appOrigin).toString(),
      eventId: input.eventId,
      subaccountCode: order.subaccountCode,
      transactionChargeKobo: order.transactionChargeKobo,
    });

    return {
      reference,
      accessToken,
      authorizationUrl,
      status: "pending" as const,
    };
  } catch (error) {
    await failPendingOrder(order.id);
    if (error instanceof PaymentError) {
      throw error;
    }
    console.error("Paystack checkout initialization failed.", error);
    throw new PaymentError(
      502,
      "PAYMENT_PROVIDER_UNAVAILABLE",
      "Secure checkout is temporarily unavailable. Please try again.",
    );
  }
}

export async function verifyAndSettlePayment(reference: string) {
  const verified = await verifyPaystack(reference);
  if (verified.status !== "success") {
    throw new PaymentError(
      409,
      "PAYMENT_NOT_CONFIRMED",
      "Paystack has not confirmed this payment yet.",
    );
  }

  const database = getTransactionalDatabase();
  const result = await database.transaction(async (transaction) => {
    const [payment] = await transaction
      .select({
        orderId: payments.orderId,
        paymentStatus: payments.status,
        paymentReference: payments.reference,
        amountKobo: payments.amountKobo,
        orderStatus: orders.status,
        holdExpiresAt: orders.holdExpiresAt,
      })
      .from(payments)
      .innerJoin(orders, eq(orders.id, payments.orderId))
      .where(eq(payments.reference, reference))
      .for("update");

    if (!payment || verified.amount !== payment.amountKobo) {
      throw new PaymentError(
        400,
        "PAYMENT_AMOUNT_MISMATCH",
        "The verified payment does not match the order total.",
      );
    }

    if (verified.currency !== "NGN" || verified.reference !== payment.paymentReference) {
      throw new PaymentError(
        400,
        "PAYMENT_DETAILS_MISMATCH",
        "The verified payment details do not match this order.",
      );
    }

    if (payment.paymentStatus === "successful" && payment.orderStatus === "paid") {
      return { orderId: payment.orderId, status: "paid" as const };
    }

    const now = new Date();
    const canIssueTickets =
      payment.orderStatus === "pending" && payment.holdExpiresAt > now;
    const orderLines = await transaction
      .select({
        ticketTypeId: orderItems.ticketTypeId,
        quantity: orderItems.quantity,
      })
      .from(orderItems)
      .where(eq(orderItems.orderId, payment.orderId));

    if (payment.orderStatus === "pending") {
      for (const line of orderLines) {
        if (canIssueTickets) {
          const [updatedInventory] = await transaction
            .update(ticketTypes)
            .set({
              reservedQuantity: sql`${ticketTypes.reservedQuantity} - ${line.quantity}`,
              soldQuantity: sql`${ticketTypes.soldQuantity} + ${line.quantity}`,
              updatedAt: now,
            })
            .where(
              and(
                eq(ticketTypes.id, line.ticketTypeId),
                sql`${ticketTypes.reservedQuantity} >= ${line.quantity}`,
              ),
            )
            .returning({ id: ticketTypes.id });
          if (!updatedInventory) {
            throw new Error("Reserved ticket inventory could not be settled.");
          }
        } else {
          await decrementReservedInventory(
            transaction,
            line.ticketTypeId,
            line.quantity,
          );
        }
      }
    }

    const orderStatus = canIssueTickets ? "paid" : "refund_required";
    await transaction
      .update(orders)
      .set({
        status: orderStatus,
        providerFeeKobo: verified.feesKobo,
        updatedAt: now,
      })
      .where(eq(orders.id, payment.orderId));
    await transaction
      .update(payments)
      .set({
        status: "successful",
        providerTransactionId: verified.id,
        feesKobo: verified.feesKobo,
        verifiedAt: now,
        updatedAt: now,
      })
      .where(eq(payments.reference, reference));

    if (canIssueTickets) {
      await transaction
        .update(tickets)
        .set({ status: "valid" })
        .where(eq(tickets.orderId, payment.orderId));
    }

    return { orderId: payment.orderId, status: orderStatus };
  });

  return result;
}

export async function getOrderReceipt(
  reference: string,
  accessToken: string,
) {
  const [order] = await getDatabase()
    .select({
      id: orders.id,
      reference: orders.reference,
      eventId: orders.eventId,
      buyerName: orders.buyerName,
      status: orders.status,
      subtotalKobo: orders.subtotalKobo,
      totalKobo: orders.totalKobo,
      accessTokenHash: orders.accessTokenHash,
    })
    .from(orders)
    .where(eq(orders.reference, reference))
    .limit(1);

  if (!order || !tokensMatch(order.accessTokenHash, accessToken)) {
    throw new PaymentError(
      404,
      "ORDER_NOT_FOUND",
      "This order could not be found.",
    );
  }

  const [event] = await getDatabase()
    .select({ title: events.title, slug: events.slug })
    .from(events)
    .where(eq(events.id, order.eventId))
    .limit(1);
  const ticketRows = await getDatabase()
    .select({
      id: tickets.id,
      status: tickets.status,
      ticketName: orderItems.ticketName,
    })
    .from(tickets)
    .innerJoin(orderItems, eq(orderItems.id, tickets.orderItemId))
    .where(eq(tickets.orderId, order.id))
    .orderBy(asc(tickets.createdAt), asc(tickets.id));

  return {
    reference: order.reference,
    status: order.status,
    event: event?.title ?? "Event",
    eventSlug: event?.slug ?? "",
    buyerName: order.buyerName,
    subtotalKobo: order.subtotalKobo,
    totalKobo: order.totalKobo,
    tickets: ticketRows.map((ticket) => ({
      id: ticket.id,
      name: ticket.ticketName,
      status: ticket.status,
      qrToken:
        ticket.status === "valid"
          ? createTicketQrToken(accessToken, ticket.id)
          : null,
    })),
  };
}

export async function getOrderBuyerEmail(
  reference: string,
  accessToken: string,
) {
  const [order] = await getDatabase()
    .select({
      buyerEmail: orders.buyerEmail,
      accessTokenHash: orders.accessTokenHash,
    })
    .from(orders)
    .where(eq(orders.reference, reference))
    .limit(1);

  if (!order || !tokensMatch(order.accessTokenHash, accessToken)) {
    throw new PaymentError(
      404,
      "ORDER_NOT_FOUND",
      "This order could not be found.",
    );
  }

  return order.buyerEmail;
}

export function verifyPaystackWebhookSignature(
  rawBody: string,
  signature: string | null,
) {
  const secret = getPaystackSecret();
  if (!signature || !/^[a-f0-9]{128}$/i.test(signature)) {
    return false;
  }

  const expected = createHmac("sha512", secret).update(rawBody).digest();
  const received = Buffer.from(signature, "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function parsePaystackWebhook(value: unknown) {
  if (
    typeof value !== "object" ||
    value === null ||
    !("event" in value) ||
    value.event !== "charge.success" ||
    !("data" in value) ||
    typeof value.data !== "object" ||
    value.data === null ||
    !("reference" in value.data) ||
    typeof value.data.reference !== "string" ||
    !isReference(value.data.reference)
  ) {
    return null;
  }

  return { reference: value.data.reference };
}

async function initializePaystack({
  amountKobo,
  email,
  reference,
  callbackUrl,
  eventId,
  subaccountCode,
  transactionChargeKobo,
}: {
  amountKobo: number;
  email: string;
  reference: string;
  callbackUrl: string;
  eventId: string;
  subaccountCode: string;
  transactionChargeKobo: number;
}) {
  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      authorization: `Bearer ${getPaystackSecret()}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      email,
      amount: amountKobo,
      currency: "NGN",
      reference,
      callback_url: callbackUrl,
      subaccount: subaccountCode,
      transaction_charge: transactionChargeKobo,
      bearer: "account",
      metadata: { event_id: eventId },
    }),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });

  const payload = await readPaystackResponse(response);
  if (
    typeof payload.data !== "object" ||
    payload.data === null ||
    !("authorization_url" in payload.data) ||
    typeof payload.data.authorization_url !== "string" ||
    !("reference" in payload.data) ||
    payload.data.reference !== reference
  ) {
    throw new PaymentError(
      502,
      "PAYMENT_PROVIDER_ERROR",
      "Paystack did not return a valid checkout session.",
    );
  }

  return payload.data.authorization_url;
}

async function verifyPaystack(reference: string): Promise<PaystackTransaction> {
  if (!isReference(reference)) {
    throw new PaymentError(
      400,
      "INVALID_PAYMENT_REFERENCE",
      "The payment reference is invalid.",
    );
  }

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { authorization: `Bearer ${getPaystackSecret()}` },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    },
  );
  const payload = await readPaystackResponse(response);
  if (
    typeof payload.data !== "object" ||
    payload.data === null ||
    !("id" in payload.data) ||
    (typeof payload.data.id !== "number" &&
      typeof payload.data.id !== "string") ||
    !("reference" in payload.data) ||
    typeof payload.data.reference !== "string" ||
    !("status" in payload.data) ||
    typeof payload.data.status !== "string" ||
    !("amount" in payload.data) ||
    typeof payload.data.amount !== "number" ||
    !("currency" in payload.data) ||
    typeof payload.data.currency !== "string" ||
    !("fees" in payload.data) ||
    (typeof payload.data.fees !== "number" && payload.data.fees !== null)
  ) {
    throw new PaymentError(
      502,
      "PAYMENT_PROVIDER_ERROR",
      "Paystack returned an invalid transaction verification response.",
    );
  }

  return {
    id: String(payload.data.id),
    reference: payload.data.reference,
    status: payload.data.status,
    amount: payload.data.amount,
    currency: payload.data.currency,
    feesKobo: payload.data.fees,
  };
}

export async function readPaystackResponse(response: Response) {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) {
      throw new PaymentError(
        502,
        "PAYMENT_PROVIDER_ERROR",
        "Paystack returned an unreadable response.",
      );
    }
    throw error;
  }

  if (
    !response.ok ||
    typeof payload !== "object" ||
    payload === null ||
    !("status" in payload) ||
    payload.status !== true ||
    !("data" in payload)
  ) {
    throw new PaymentError(
      502,
      "PAYMENT_PROVIDER_ERROR",
      "Paystack could not complete the payment request.",
    );
  }

  return payload as { data: unknown };
}

export function getPaystackSecret() {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  const mode = getPaystackMode(process.env.VERCEL_ENV);
  if (!isPaystackSecretForMode(secret, mode)) {
    throw new PaymentError(
      503,
      "PAYSTACK_KEY_NOT_CONFIGURED",
      `Paystack ${mode} mode is not configured on this server.`,
    );
  }

  return secret;
}

async function releaseExpiredOrders(
  transaction: PaymentTransaction,
  now: Date,
) {
  const expiredOrders = await transaction
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.status, "pending"), lte(orders.holdExpiresAt, now)))
    .limit(50)
    .for("update");

  for (const expiredOrder of expiredOrders) {
    const [updated] = await transaction
      .update(orders)
      .set({ status: "expired", updatedAt: now })
      .where(and(eq(orders.id, expiredOrder.id), eq(orders.status, "pending")))
      .returning({ id: orders.id });
    if (!updated) {
      continue;
    }

    const lines = await transaction
      .select({
        ticketTypeId: orderItems.ticketTypeId,
        quantity: orderItems.quantity,
      })
      .from(orderItems)
      .where(eq(orderItems.orderId, updated.id));
    for (const line of lines) {
      await decrementReservedInventory(
        transaction,
        line.ticketTypeId,
        line.quantity,
      );
    }
    await transaction
      .update(payments)
      .set({ status: "failed", updatedAt: now })
      .where(and(eq(payments.orderId, updated.id), eq(payments.status, "pending")));
  }
}

async function decrementReservedInventory(
  transaction: PaymentTransaction,
  ticketTypeId: string,
  quantity: number,
) {
  const [updated] = await transaction
    .update(ticketTypes)
    .set({
      reservedQuantity: sql`${ticketTypes.reservedQuantity} - ${quantity}`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(ticketTypes.id, ticketTypeId),
        sql`${ticketTypes.reservedQuantity} >= ${quantity}`,
      ),
    )
    .returning({ id: ticketTypes.id });

  if (!updated) {
    throw new Error("Reserved ticket inventory could not be released.");
  }
}

async function failPendingOrder(orderId: string) {
  const database = getTransactionalDatabase();
  await database.transaction(async (transaction) => {
    const [updated] = await transaction
      .update(orders)
      .set({ status: "failed", updatedAt: new Date() })
      .where(and(eq(orders.id, orderId), eq(orders.status, "pending")))
      .returning({ id: orders.id });
    if (!updated) {
      return;
    }

    const lines = await transaction
      .select({
        ticketTypeId: orderItems.ticketTypeId,
        quantity: orderItems.quantity,
      })
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId));
    for (const line of lines) {
      await decrementReservedInventory(
        transaction,
        line.ticketTypeId,
        line.quantity,
      );
    }

    await transaction
      .update(payments)
      .set({ status: "failed", updatedAt: new Date() })
      .where(and(eq(payments.orderId, orderId), eq(payments.status, "pending")));
  });
}

function tokensMatch(expectedHash: string, token: string) {
  const expected = Buffer.from(expectedHash, "hex");
  const actual = Buffer.from(hashSecureToken(token), "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}

function isReference(value: string) {
  return /^hadu_[0-9a-f]{32}$/i.test(value);
}
