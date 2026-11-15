"use client";

import { useState } from "react";
import {
  formatNaira,
  getPricingEstimate,
  PLATFORM_FEE_PERCENT,
} from "@/features/pricing/pricing-model";

const MAX_TICKET_PRICE_NGN = 1_000_000_000;
const MAX_TICKET_COUNT = 1_000_000;

export function PricingCalculator() {
  const [ticketPrice, setTicketPrice] = useState("");
  const [ticketCount, setTicketCount] = useState("");
  const price = parseAmount(ticketPrice, MAX_TICKET_PRICE_NGN);
  const count = parseAmount(ticketCount, MAX_TICKET_COUNT);
  const { estimatedPayoutNgn, grossRevenueNgn, haduFeeNgn } =
    getPricingEstimate(price, count);

  return (
    <div className="pricing-calculator">
      <div className="pricing-calculator-inputs">
        <label className="pricing-calculator-field" htmlFor="pricing-ticket-price">
          <span>Ticket price</span>
          <span className="pricing-calculator-input-wrap">
            <span aria-hidden="true">₦</span>
            <input
              autoComplete="off"
              id="pricing-ticket-price"
              inputMode="numeric"
              max={MAX_TICKET_PRICE_NGN}
              min="0"
              onChange={(event) => setTicketPrice(event.currentTarget.value)}
              placeholder="5,000"
              type="number"
              value={ticketPrice}
            />
          </span>
        </label>

        <label className="pricing-calculator-field" htmlFor="pricing-ticket-count">
          <span>Expected tickets sold</span>
          <span className="pricing-calculator-input-wrap">
            <input
              autoComplete="off"
              id="pricing-ticket-count"
              inputMode="numeric"
              max={MAX_TICKET_COUNT}
              min="0"
              onChange={(event) => setTicketCount(event.currentTarget.value)}
              placeholder="100"
              type="number"
              value={ticketCount}
            />
            <span>tickets</span>
          </span>
        </label>
      </div>

      <section
        aria-label="Estimated event revenue"
        aria-live="polite"
        className="pricing-calculator-results"
      >
        <p>Estimated payout</p>
        <strong className="pricing-calculator-net">
          {formatNaira(estimatedPayoutNgn)}
        </strong>
        <dl>
          <div>
            <dt>Gross revenue</dt>
            <dd>{formatNaira(grossRevenueNgn)}</dd>
          </div>
          <div>
            <dt>Hadu fee ({PLATFORM_FEE_PERCENT}%)</dt>
            <dd>-{formatNaira(haduFeeNgn)}</dd>
          </div>
        </dl>
      </section>

      <p className="pricing-calculator-note">
        Estimate assumes all tickets sell at the price entered and includes the
        Hadu fee only. Online checkout isn’t live yet; final charges and who
        covers the fee will be shown before tickets go on sale.
      </p>
    </div>
  );
}

function parseAmount(value: string, maximum: number) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    return 0;
  }
  return Math.min(Math.floor(amount), maximum);
}
