"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ButtonSpinner } from "@/components/button-spinner";
import { NigerianPhoneInput } from "@/features/events/components/nigerian-phone-input";
import { formatNaira } from "@/features/events/date-utils";
import type { EventTicketType } from "@/features/events/types";

export function TicketCheckout({
  eventId,
  isTestMode,
  ticketTypes,
  payoutReady,
}: {
  eventId: string;
  isTestMode: boolean;
  ticketTypes: EventTicketType[];
  payoutReady: boolean;
}) {
  const router = useRouter();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [ticketSearch, setTicketSearch] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [buyerPhone, setBuyerPhone] = useState("");

  const selectedTickets = ticketTypes.flatMap((ticket) => {
    if (!ticket.id || (quantities[ticket.id] ?? 0) <= 0) {
      return [];
    }
    return [{
      ticketTypeId: ticket.id,
      quantity: quantities[ticket.id],
      ticket,
    }];
  });
  const subtotal = selectedTickets.reduce(
    (total, { ticket, quantity }) => total + ticket.price * quantity,
    0,
  );
  const total = subtotal;
  const hasPaidTickets = ticketTypes.some((ticket) => ticket.price > 0);
  const hasPaidTicketsSelected = selectedTickets.some(
    ({ ticket }) => ticket.price > 0,
  );
  const selectedTicketCount = selectedTickets.reduce(
    (totalCount, item) => totalCount + item.quantity,
    0,
  );
  const visibleTicketTypes = ticketTypes.filter((ticket) =>
    ticket.name.toLowerCase().includes(ticketSearch.trim().toLowerCase()),
  );

  async function beginCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || selectedTickets.length === 0) {
      return;
    }
    if (!payoutReady && hasPaidTicketsSelected) {
      setError(
        "Paid ticket checkout is not available yet. Please contact the organizer.",
      );
      return;
    }

    const invalidQuantity = selectedTickets.find(
      ({ ticket, quantity }) =>
        quantity < ticket.minPerOrder ||
        quantity > ticket.maxPerOrder ||
        quantity > (ticket.availableQuantity ?? ticket.quantity),
    );
    if (invalidQuantity) {
      setError(
        `Choose between ${invalidQuantity.ticket.minPerOrder} and ${Math.min(
          invalidQuantity.ticket.maxPerOrder,
          invalidQuantity.ticket.availableQuantity ??
            invalidQuantity.ticket.quantity,
        )} ${invalidQuantity.ticket.name} tickets.`,
      );
      return;
    }

    const formData = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/payments/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eventId,
          buyerName: formData.get("buyerName"),
          buyerEmail: formData.get("buyerEmail"),
          buyerPhone: formData.get("buyerPhone"),
          items: selectedTickets.map(({ ticketTypeId, quantity }) => ({
            ticketTypeId,
            quantity,
          })),
        }),
      });
      const result = await readJsonResponse(response);
      if (!response.ok) {
        setError(getApiErrorMessage(result));
        return;
      }

      const checkout = getCheckoutData(result);
      if (!checkout) {
        setError("We could not start checkout. Please try again.");
        return;
      }

      sessionStorage.setItem(
        `hadu:order-access:${checkout.reference}`,
        checkout.accessToken,
      );
      if (checkout.authorizationUrl) {
        window.location.assign(checkout.authorizationUrl);
      } else {
        router.push(
          `/checkout/return?reference=${encodeURIComponent(checkout.reference)}`,
        );
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We could not start checkout. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  if (ticketTypes.length === 0 || ticketTypes.every((ticket) => !ticket.id)) {
    return (
      <>
        <button className="button-primary" disabled type="button">
          Ticket sales are not open yet
        </button>
        <p className="ticket-note">Tickets will be available here soon.</p>
      </>
    );
  }

  return (
    <form className="ticket-checkout" onSubmit={beginCheckout}>
      {isTestMode && (
        <p className="checkout-test-notice">
          Paystack test mode — no real payment will be charged.
        </p>
      )}
      {hasPaidTickets && !payoutReady && (
        <p className="checkout-payout-notice" role="status">
          Paid ticket checkout is not available yet. Contact the organizer for
          an update.
        </p>
      )}
      <fieldset className="checkout-ticket-list">
        <legend>Choose tickets</legend>
        {ticketTypes.length > 4 && (
          <input
            aria-label="Search ticket types"
            className="checkout-ticket-search"
            onChange={(event) => setTicketSearch(event.target.value)}
            placeholder="Search ticket types"
            type="search"
            value={ticketSearch}
          />
        )}
        {visibleTicketTypes.length === 0 ? (
          <p className="checkout-ticket-empty">
            No ticket types match “{ticketSearch}”.
          </p>
        ) : visibleTicketTypes.map((ticket) => {
          const id = ticket.id;
          if (!id) {
            return null;
          }
          const available = ticket.availableQuantity ?? ticket.quantity;
          const quantity = quantities[id] ?? 0;
          const maximum = Math.min(ticket.maxPerOrder, available, 100);
          const soldOut = available <= 0 || maximum < ticket.minPerOrder;

          return (
            <div className="checkout-ticket-row" key={id}>
              <div>
                <strong>{ticket.name}</strong>
                <span>
                  {ticket.price === 0 ? "Free" : formatNaira(ticket.price)}
                  {soldOut
                    ? " · Sold out"
                    : ` · ${available.toLocaleString("en-NG")} available`}
                </span>
                {!soldOut && ticket.minPerOrder > 1 && (
                  <small>Minimum {ticket.minPerOrder} per order</small>
                )}
              </div>
              <label>
                <span className="visually-hidden">Quantity for {ticket.name}</span>
                <input
                  aria-label={`Quantity for ${ticket.name}`}
                  disabled={
                    soldOut || pending || (!payoutReady && ticket.price > 0)
                  }
                  max={maximum}
                  min={0}
                  onChange={(change) => {
                    const value = Number(change.target.value);
                    setQuantities((current) => ({ ...current, [id]: value }));
                  }}
                  type="number"
                  value={quantity}
                />
              </label>
            </div>
          );
        })}
      </fieldset>

      <label className="checkout-field">
        Your name
        <input
          autoComplete="name"
          maxLength={160}
          minLength={2}
          name="buyerName"
          required
        />
      </label>
      <label className="checkout-field">
        Email for your tickets
        <input
          autoComplete="email"
          maxLength={254}
          name="buyerEmail"
          required
          type="email"
        />
      </label>
      <label className="checkout-field">
        Phone number
        <NigerianPhoneInput
          id="ticket-buyer-phone"
          name="buyerPhone"
          onChange={setBuyerPhone}
          required
          value={buyerPhone}
        />
      </label>
      <p className="ticket-note">
        Your number is shared with the event organizer for attendee
        coordination and check-in.
      </p>

      <dl className="checkout-total">
        <div className="checkout-grand-total">
          <dt>
            Total
            <span className="checkout-selected-count">
              {selectedTicketCount}{" "}
              {selectedTicketCount === 1 ? "ticket" : "tickets"}
            </span>
          </dt>
          <dd>{formatNaira(total)}</dd>
        </div>
      </dl>
      <p className="ticket-note">
        The displayed ticket price is the amount you pay. No Hadu fee is added.
      </p>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="button-primary"
        disabled={pending || selectedTickets.length === 0}
        type="submit"
      >
        {pending ? (
          <ButtonSpinner label="Preparing checkout" />
        ) : (
          "Continue to secure checkout"
        )}
      </button>
      <p className="ticket-note">No account needed to attend.</p>
    </form>
  );
}

function getCheckoutData(value: unknown) {
  if (
    typeof value !== "object" ||
    value === null ||
    !("data" in value) ||
    typeof value.data !== "object" ||
    value.data === null ||
    !("reference" in value.data) ||
    typeof value.data.reference !== "string" ||
    !("accessToken" in value.data) ||
    typeof value.data.accessToken !== "string" ||
    !("authorizationUrl" in value.data) ||
    (typeof value.data.authorizationUrl !== "string" &&
      value.data.authorizationUrl !== null)
  ) {
    return null;
  }

  if (value.data.accessToken.length < 32) {
    return null;
  }

  return {
    reference: value.data.reference,
    accessToken: value.data.accessToken,
    authorizationUrl: value.data.authorizationUrl,
  };
}

function getApiErrorMessage(value: unknown) {
  if (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "object" &&
    value.error !== null &&
    "message" in value.error &&
    typeof value.error.message === "string"
  ) {
    return value.error.message;
  }

  return "We could not start checkout. Please try again.";
}

async function readJsonResponse(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text.trim()) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }
}
