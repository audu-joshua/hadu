"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ButtonSpinner } from "@/components/button-spinner";
import { NigerianPhoneInput } from "@/features/events/components/nigerian-phone-input";
import { formatNaira } from "@/features/events/date-utils";
import type { EventTicketType } from "@/features/events/types";
import styles from "./ticket-checkout.module.css";

export function TicketCheckout({
  eventId,
  ticketTypes,
  payoutReady,
}: {
  eventId: string;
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

  function changeQuantity(ticket: EventTicketType, amount: number) {
    if (!ticket.id) {
      return;
    }

    const id = ticket.id;
    const available = ticket.availableQuantity ?? ticket.quantity;
    const maximum = Math.min(ticket.maxPerOrder, available, 100);
    const currentQuantity = quantities[id] ?? 0;
    const nextQuantity =
      amount > 0 && currentQuantity === 0
        ? Math.min(ticket.minPerOrder, maximum)
        : Math.max(
            0,
            Math.min(maximum, currentQuantity + amount),
          );
    setQuantities((current) => ({ ...current, [id]: nextQuantity }));
  }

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
      <div className={styles.unavailable}>
        <button className="button-primary" disabled type="button">
          Ticket sales are not open yet
        </button>
        <p className="ticket-note">Tickets will be available here soon.</p>
      </div>
    );
  }

  return (
    <form className={`ticket-checkout ${styles.checkoutForm}`} onSubmit={beginCheckout}>
      <div className={styles.scrollContent}>
        {hasPaidTickets && !payoutReady && (
          <p className="checkout-payout-notice" role="status">
            Paid ticket checkout is not available yet. Contact the organizer for
            an update.
          </p>
        )}
        <fieldset className={`checkout-ticket-list ${styles.ticketList}`}>
          <legend>
            <span className={styles.stepNumber}>1</span>
            <span>Choose your tickets</span>
          </legend>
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
            const amountAvailable =
              available <= 0
                ? "Sold out"
                : available <= 5
                  ? `Only ${available} left`
                  : `${available.toLocaleString("en-NG")} available`;

            return (
              <div
                className={`checkout-ticket-row ${styles.ticketRow}${quantity > 0 ? ` ${styles.ticketSelected}` : ""}`}
                key={id}
              >
                <div className={styles.ticketDescription}>
                  <strong>{ticket.name}</strong>
                  <span className={styles.ticketPrice}>
                    {ticket.price === 0 ? "Free" : formatNaira(ticket.price)}
                  </span>
                  <span className={soldOut ? styles.soldOut : styles.availability}>
                    {amountAvailable}
                    {!soldOut && (
                      <> · {ticket.minPerOrder}–{ticket.maxPerOrder} per order</>
                    )}
                  </span>
                </div>
                <div
                  aria-label={`${ticket.name} ticket quantity`}
                  className={styles.quantityControl}
                >
                  <button
                    aria-label={`Remove one ${ticket.name} ticket`}
                    disabled={
                      soldOut ||
                      pending ||
                      quantity === 0 ||
                      (!payoutReady && ticket.price > 0)
                    }
                    onClick={() =>
                      changeQuantity(ticket, quantity <= ticket.minPerOrder ? -quantity : -1)
                    }
                    type="button"
                  >
                    <MinusIcon />
                  </button>
                  <output aria-label={`Quantity for ${ticket.name}`} aria-live="polite">
                    {quantity}
                  </output>
                  <button
                    aria-label={`Add one ${ticket.name} ticket`}
                    disabled={
                      soldOut ||
                      pending ||
                      quantity >= maximum ||
                      (!payoutReady && ticket.price > 0)
                    }
                    onClick={() => changeQuantity(ticket, 1)}
                    type="button"
                  >
                    <PlusIcon />
                  </button>
                </div>
              </div>
            );
          })}
        </fieldset>

        <fieldset className={styles.details}>
          <legend>
            <span className={styles.stepNumber}>2</span>
            <span>Your details</span>
          </legend>
          <div className={styles.detailsGrid}>
            <label className="checkout-field">
              Your name
              <input
                autoComplete="name"
                maxLength={160}
                minLength={2}
                name="buyerName"
                placeholder="Full name"
                required
              />
            </label>
            <label className="checkout-field">
              Email for your tickets
              <input
                autoComplete="email"
                maxLength={254}
                name="buyerEmail"
                placeholder="Email address"
                required
                type="email"
              />
            </label>
            <label className={`checkout-field ${styles.phoneField}`}>
              Phone number
              <NigerianPhoneInput
                id="ticket-buyer-phone"
                name="buyerPhone"
                onChange={setBuyerPhone}
                required
                value={buyerPhone}
              />
            </label>
          </div>
          <p className="ticket-note">
            Your number is shared with the event organizer for attendee
            coordination and check-in.
          </p>
        </fieldset>
      </div>

      <div className={styles.checkoutFooter}>
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        <dl className="checkout-total">
          <div className="checkout-grand-total">
            <dt>
              Total
              <span className="checkout-selected-count">
                · {selectedTicketCount}{" "}
                {selectedTicketCount === 1 ? "ticket" : "tickets"}
              </span>
            </dt>
            <dd>{formatNaira(total)}</dd>
          </div>
        </dl>
        {selectedTickets.length === 0 && (
          <p className={styles.selectTicketPrompt}>
            Choose at least one ticket to continue
          </p>
        )}
        <button
          className={`button-primary ${styles.continueButton}`}
          disabled={pending || selectedTickets.length === 0}
          type="submit"
        >
          {pending ? (
            <ButtonSpinner label="Preparing checkout" />
          ) : (
            <>
              <LockIcon />
              Continue to secure checkout
            </>
          )}
        </button>
      </div>
    </form>
  );
}

function MinusIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <path d="M5 10h10" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <path d="M10 5v10M5 10h10" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <rect height="8" rx="1.5" width="12" x="4" y="9" />
      <path d="M6.5 9V6.5a3.5 3.5 0 0 1 7 0V9" />
    </svg>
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
