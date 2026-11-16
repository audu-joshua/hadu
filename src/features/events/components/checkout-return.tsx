"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { AppLoader } from "@/components/app-loader";
import { formatNaira } from "@/features/events/date-utils";

type Receipt = {
  reference: string;
  status: string;
  event: string;
  eventSlug: string;
  buyerName: string;
  subtotalKobo: number;
  totalKobo: number;
  tickets: Array<{
    id: string;
    name: string;
    status: string;
    qrToken: string | null;
  }>;
};

export function CheckoutReturn({ reference }: { reference: string }) {
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    async function verify() {
      setPending(true);
      setError(null);
      try {
        const accessToken = sessionStorage.getItem(
          `hadu:order-access:${reference}`,
        );
        if (!accessToken) {
          setError(
            "This browser no longer has the secure order link. Contact the event organizer with your payment reference.",
          );
          return;
        }

        const response = await fetch("/api/v1/payments/verify", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ reference, accessToken }),
        });
        const result: unknown = await response.json();
        if (!response.ok) {
          if (active) {
            setError(getApiErrorMessage(result));
          }
          return;
        }
        const data = getReceipt(result);
        if (!data) {
          if (active) {
            setError("Your order receipt could not be loaded.");
          }
          return;
        }

        if (active) {
          setReceipt(data);
        }
      } catch (caught) {
        if (active) {
          setError(
            caught instanceof Error
              ? caught.message
              : "We could not verify your payment. Please try again.",
          );
        }
      } finally {
        if (active) {
          setPending(false);
        }
      }
    }

    void verify();
    return () => {
      active = false;
    };
  }, [attempt, reference]);

  return (
    <main className="checkout-return-page">
      <section aria-live="polite" className="checkout-return-card">
        {pending && !receipt ? (
          <>
            <AppLoader
              className="checkout-return-loader"
              label="Confirming your payment"
              size="large"
            />
            <p className="section-kicker">Secure checkout</p>
            <h1>Confirming your payment</h1>
            <p>We’re checking the payment directly with Paystack.</p>
          </>
        ) : error ? (
          <>
            <p className="section-kicker">Payment status</p>
            <h1>We could not confirm your tickets yet</h1>
            <p className="auth-error" role="alert">
              {error}
            </p>
            <button
              className="button-primary"
              onClick={() => setAttempt((current) => current + 1)}
              type="button"
            >
              Check payment again
            </button>
            <p className="ticket-note">Reference: {reference}</p>
          </>
        ) : receipt ? (
          <>
            <p className="section-kicker">Payment confirmed</p>
            <h1>Your tickets are ready.</h1>
            <p>
              {receipt.event} · Order {receipt.reference}
            </p>
            <dl className="checkout-total checkout-receipt-total">
              {receipt.totalKobo === receipt.subtotalKobo && (
                <div>
                  <dt>Tickets</dt>
                  <dd>{formatNaira(receipt.subtotalKobo / 100)}</dd>
                </div>
              )}
              <div className="checkout-grand-total">
                <dt>Total paid</dt>
                <dd>{formatNaira(receipt.totalKobo / 100)}</dd>
              </div>
            </dl>
            <div className="checkout-issued-tickets">
              {receipt.tickets.map((ticket, index) => (
                <article className="checkout-issued-ticket" key={ticket.id}>
                  <div>
                    <p className="section-kicker">
                      {ticket.name} · Ticket {index + 1}
                    </p>
                    {ticket.qrToken ? (
                      <QRCodeSVG
                        aria-label={`QR ticket for ${ticket.name}`}
                        size={190}
                        value={ticket.qrToken}
                      />
                    ) : (
                      <p>This ticket is awaiting payment confirmation.</p>
                    )}
                  </div>
                </article>
              ))}
            </div>
            {receipt.eventSlug && (
              <Link
                className="dashboard-event-action"
                href={`/events/${encodeURIComponent(receipt.eventSlug)}`}
              >
                Return to event
              </Link>
            )}
            <p className="ticket-note">
              Keep this page open or save each QR code. A copy is also sent to
              the email address used at checkout when email delivery is
              configured.
            </p>
          </>
        ) : null}
      </section>
    </main>
  );
}

function getReceipt(value: unknown): Receipt | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("data" in value) ||
    typeof value.data !== "object" ||
    value.data === null ||
    !("reference" in value.data) ||
    typeof value.data.reference !== "string" ||
    !("status" in value.data) ||
    typeof value.data.status !== "string" ||
    !("event" in value.data) ||
    typeof value.data.event !== "string" ||
    !("eventSlug" in value.data) ||
    typeof value.data.eventSlug !== "string" ||
    !("buyerName" in value.data) ||
    typeof value.data.buyerName !== "string" ||
    !("subtotalKobo" in value.data) ||
    typeof value.data.subtotalKobo !== "number" ||
    !("totalKobo" in value.data) ||
    typeof value.data.totalKobo !== "number" ||
    !("tickets" in value.data) ||
    !Array.isArray(value.data.tickets)
  ) {
    return null;
  }

  const tickets = value.data.tickets;
  if (!tickets.every(isReceiptTicket)) {
    return null;
  }

  return {
    reference: value.data.reference,
    status: value.data.status,
    event: value.data.event,
    eventSlug: value.data.eventSlug,
    buyerName: value.data.buyerName,
    subtotalKobo: value.data.subtotalKobo,
    totalKobo: value.data.totalKobo,
    tickets: value.data.tickets,
  };
}

function isReceiptTicket(
  ticket: unknown,
): ticket is Receipt["tickets"][number] {
  return (
    typeof ticket === "object" &&
    ticket !== null &&
    "id" in ticket &&
    typeof ticket.id === "string" &&
    "name" in ticket &&
    typeof ticket.name === "string" &&
    "status" in ticket &&
    typeof ticket.status === "string" &&
    "qrToken" in ticket &&
    (typeof ticket.qrToken === "string" || ticket.qrToken === null)
  );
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

  return "We could not verify your payment. Please try again.";
}
