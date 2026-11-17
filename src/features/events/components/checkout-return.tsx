"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  }>;
};

export function CheckoutReturn({ reference }: { reference: string }) {
  const router = useRouter();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [secondsRemaining, setSecondsRemaining] = useState(5);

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

        if (data.status !== "paid") {
          if (active) {
            setError(
              "Your payment is still being confirmed. Please check again in a moment.",
            );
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

  useEffect(() => {
    if (!receipt || secondsRemaining === 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      setSecondsRemaining((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [receipt, secondsRemaining]);

  useEffect(() => {
    if (receipt && secondsRemaining === 0) {
      router.replace("/");
    }
  }, [receipt, router, secondsRemaining]);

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
            <p className="checkout-email-note">
              Check the email address you used at checkout for your QR{" "}
              {receipt.tickets.length === 1 ? "ticket" : "tickets"}. You’ll
              need {receipt.tickets.length === 1 ? "it" : "them"} at the event
              entrance.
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
            <div aria-live="polite" className="checkout-home-countdown" role="status">
              <span aria-hidden="true" className="checkout-home-countdown-ring">
                <svg viewBox="0 0 44 44">
                  <circle className="checkout-home-countdown-track" cx="22" cy="22" r="18" />
                  <circle
                    className="checkout-home-countdown-progress"
                    cx="22"
                    cy="22"
                    r="18"
                    strokeDasharray="113.1"
                    strokeDashoffset={113.1 * (1 - secondsRemaining / 5)}
                  />
                </svg>
                <span>{secondsRemaining}</span>
              </span>
              <p className="checkout-home-countdown-copy">
                Taking you home in <strong>{secondsRemaining} seconds</strong>.
              </p>
            </div>
            <Link className="checkout-home-link" href="/">
              Go home now
            </Link>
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
    typeof ticket.status === "string"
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
