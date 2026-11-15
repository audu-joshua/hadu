"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  EXAMPLE_TICKET_PRICE_NGN,
  formatNaira,
  getPricingEstimate,
  PLATFORM_FEE_PERCENT,
} from "@/features/pricing/pricing-model";

export function PricingMenuItem({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [pricingVisible, setPricingVisible] = useState(false);
  const [pricingClosing, setPricingClosing] = useState(false);
  const exampleFee = getPricingEstimate(
    EXAMPLE_TICKET_PRICE_NGN,
    1,
  ).haduFeeNgn;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!pricingOpen || !dialog) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    const frame = window.requestAnimationFrame(() => setPricingVisible(true));

    return () => {
      window.cancelAnimationFrame(frame);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      document.body.style.overflow = previousOverflow;
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [pricingOpen]);

  function closePricing() {
    if (pricingClosing) {
      return;
    }

    setPricingClosing(true);
    setPricingVisible(false);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setPricingOpen(false);
      setPricingClosing(false);
    }, 280);
  }

  return (
    <>
      <button
        aria-controls="hadu-pricing-sheet"
        aria-haspopup="dialog"
        className={className}
        onClick={() => {
          setPricingClosing(false);
          setPricingOpen(true);
        }}
        type="button"
      >
        {children}
      </button>

      <dialog
        aria-labelledby="hadu-pricing-title"
        className={`dashboard-pricing-dialog${pricingVisible ? " is-visible" : ""}${pricingClosing ? " is-closing" : ""}`}
        id="hadu-pricing-sheet"
        onCancel={(event) => {
          event.preventDefault();
          closePricing();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            closePricing();
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
          }
        }}
        ref={dialogRef}
      >
        <div className="dashboard-pricing-sheet">
          <header className="dashboard-pricing-header">
            <div>
              <p className="section-kicker">Clear and straightforward</p>
              <h2 id="hadu-pricing-title">Simple pricing for every event.</h2>
            </div>
            <button
              aria-label="Close pricing"
              className="dashboard-pricing-close"
              onClick={closePricing}
              type="button"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                <path d="m5 5 10 10M15 5 5 15" />
              </svg>
            </button>
          </header>

          <p className="dashboard-pricing-intro">
            Create events for free. Hadu only charges when you sell a paid
            ticket.
          </p>

          <div className="pricing-breakdown-layout">
            <section
              aria-label="Hadu ticketing fee"
              className="pricing-rate-card"
            >
              <p>Per paid ticket sold</p>
              <div>
                <strong>{PLATFORM_FEE_PERCENT}%</strong>
                <span>of the ticket price</span>
              </div>
              <span className="pricing-rate-note">
                No fixed per-ticket charge.
              </span>
            </section>

            <div className="pricing-details-stack">
              <div className="pricing-example">
                <span>
                  Example: a {formatNaira(EXAMPLE_TICKET_PRICE_NGN)} ticket
                </span>
                <strong>{formatNaira(exampleFee)} Hadu fee</strong>
              </div>

              <ul className="pricing-inclusions">
                <li>
                  <span aria-hidden="true">✓</span> Free events cost ₦0
                </li>
                <li>
                  <span aria-hidden="true">✓</span> No monthly subscription
                </li>
                <li>
                  <span aria-hidden="true">✓</span> No setup fees
                </li>
              </ul>
            </div>
          </div>

          <p className="pricing-disclosure">
            Online checkout isn’t live yet. We’ll show the final fee breakdown
            and let you decide who covers the fee before paid tickets go on
            sale.
          </p>

          <div className="pricing-sheet-actions">
            <Link
              className="button-primary pricing-create-button"
              href="/create-event"
              onClick={closePricing}
            >
              Start creating an event
            </Link>
            <Link
              className="button-secondary pricing-full-page-link"
              href="/pricing"
              onClick={closePricing}
            >
              View full pricing
            </Link>
          </div>
        </div>
      </dialog>
    </>
  );
}
