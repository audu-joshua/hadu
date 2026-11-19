"use client";

import { useState } from "react";
import {
  formatNaira,
  getPricingEstimate,
  PLATFORM_FEE_PERCENT,
} from "@/features/pricing/pricing-model";

const MAX_TICKET_PRICE_NGN = 1_000_000_000;
const MAX_TICKET_COUNT = 1_000_000;
const QUICK_PICK_TICKET_COUNTS = [50, 100, 250, 500];

export function PricingCalculator({
  variant = "default",
}: {
  variant?: "default" | "hero";
}) {
  const isHero = variant === "hero";
  const [ticketPrice, setTicketPrice] = useState("5,000");
  const [ticketCount, setTicketCount] = useState("100");
  const price = parseAmount(ticketPrice, MAX_TICKET_PRICE_NGN);
  const count = parseAmount(ticketCount, MAX_TICKET_COUNT);
  const { estimatedPayoutNgn, grossRevenueNgn, haduFeeNgn } =
    getPricingEstimate(price, count);
  const { estimatedPayoutNgn: estimatedPayoutPerTicketNgn } =
    getPricingEstimate(price, 1);

  return (
    <div
      className={`pricing-calculator${isHero ? " pricing-calculator-hero" : " pricing-calculator-profit"}`}
    >
      <div className="pricing-calculator-inputs">
        <label
          className="pricing-calculator-field"
          htmlFor={`pricing-ticket-price-${variant}`}
        >
          <span>{isHero ? "Ticket price (₦)" : "Ticket price"}</span>
          <span className="pricing-calculator-input-wrap">
            {!isHero && <span aria-hidden="true">₦</span>}
            <input
              autoComplete="off"
              id={`pricing-ticket-price-${variant}`}
              inputMode="numeric"
              onChange={(event) => setTicketPrice(event.currentTarget.value)}
              onBlur={() => {
                if (ticketPrice.trim()) {
                  setTicketPrice(formatAmountInput(ticketPrice, MAX_TICKET_PRICE_NGN));
                }
              }}
              placeholder={isHero ? "5,000" : "0"}
              type="text"
              value={ticketPrice}
            />
          </span>
        </label>

        <label
          className="pricing-calculator-field"
          htmlFor={`pricing-ticket-count-${variant}`}
        >
          <span>{isHero ? "Tickets sold" : "Expected tickets sold"}</span>
          <span className="pricing-calculator-input-wrap">
            <input
              autoComplete="off"
              id={`pricing-ticket-count-${variant}`}
              inputMode="numeric"
              max={MAX_TICKET_COUNT}
              min="0"
              onChange={(event) => setTicketCount(event.currentTarget.value)}
              placeholder="0"
              type="number"
              value={ticketCount}
            />
            <span>tickets</span>
          </span>
        </label>
      </div>

      {!isHero && (
        <div
          aria-label="Quick pick expected tickets sold"
          className="pricing-calculator-quick-picks"
          role="group"
        >
          <span>Quick pick</span>
          {QUICK_PICK_TICKET_COUNTS.map((quickPickCount) => (
            <button
              aria-pressed={ticketCount === String(quickPickCount)}
              className="pricing-calculator-quick-pick"
              key={quickPickCount}
              onClick={() => setTicketCount(String(quickPickCount))}
              type="button"
            >
              {quickPickCount}
            </button>
          ))}
        </div>
      )}

      {isHero ? (
        <section
          aria-label="Estimated event revenue"
          aria-live="polite"
          className="pricing-calculator-results pricing-calculator-results-hero"
        >
          <dl>
            <div>
              <dt>Ticket sales</dt>
              <dd>{formatNaira(grossRevenueNgn)}</dd>
            </div>
            <div>
              <dt>Hadu fee · {PLATFORM_FEE_PERCENT}%</dt>
              <dd>−{formatNaira(haduFeeNgn)}</dd>
            </div>
          </dl>
          <div className="pricing-calculator-take-home">
            <div>
              <span>You keep</span>
              <strong>{formatNaira(estimatedPayoutNgn)}</strong>
            </div>
            <span className="pricing-calculator-rate-badge">
              {100 - PLATFORM_FEE_PERCENT}%
            </span>
          </div>
          <p className="pricing-calculator-note">
            Example only. Free events cost ₦0.
          </p>
        </section>
      ) : (
        <>
          <section
            aria-label="Estimated event revenue"
            aria-live="polite"
            className="pricing-calculator-results pricing-calculator-results-profit"
          >
            <dl>
              <div>
                <dt>Gross revenue</dt>
                <dd>{formatNaira(grossRevenueNgn)}</dd>
              </div>
              <div>
                <dt>Hadu fee ({PLATFORM_FEE_PERCENT}%)</dt>
                <dd>−{formatNaira(haduFeeNgn)}</dd>
              </div>
            </dl>
            <div className="pricing-calculator-payout">
              <div>
                <p>Estimated payout</p>
                <strong className="pricing-calculator-net">
                  {formatNaira(estimatedPayoutNgn)}
                </strong>
              </div>
              <span className="pricing-calculator-per-ticket">
                {formatNaira(estimatedPayoutPerTicketNgn)} per ticket
              </span>
            </div>
            <div
              aria-label={`You keep ${100 - PLATFORM_FEE_PERCENT}%; Hadu fee ${PLATFORM_FEE_PERCENT}%.`}
              className="pricing-calculator-split"
              role="img"
            >
              <span
                className="pricing-calculator-split-keep"
                style={{ width: `${100 - PLATFORM_FEE_PERCENT}%` }}
              />
              <span
                className="pricing-calculator-split-fee"
                style={{ width: `${PLATFORM_FEE_PERCENT}%` }}
              />
            </div>
            <div className="pricing-calculator-split-labels">
              <span>You keep {100 - PLATFORM_FEE_PERCENT}%</span>
              <span>Hadu fee {PLATFORM_FEE_PERCENT}%</span>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function parseAmount(value: string, maximum: number) {
  const amount = Number(value.replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) {
    return 0;
  }
  return Math.min(Math.floor(amount), maximum);
}

function formatAmountInput(value: string, maximum: number) {
  const amount = parseAmount(value, maximum);
  return amount > 0 ? new Intl.NumberFormat("en-NG").format(amount) : value;
}
