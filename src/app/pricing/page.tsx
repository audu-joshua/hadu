import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { PricingCalculator } from "@/features/pricing/components/pricing-calculator";
import {
  formatNaira,
  getPricingEstimate,
  PLATFORM_FEE_PERCENT,
} from "@/features/pricing/pricing-model";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "See Hadu's straightforward event pricing and estimate your ticket revenue.",
};

const feeExamplePrices = [1000, 5000, 10000, 20000];

const includedTools = [
  {
    number: "01",
    title: "Event setup",
    description:
      "Create an event draft, add its details, and prepare it for review.",
  },
  {
    number: "02",
    title: "Ticket planning",
    description:
      "Set up ticket types, prices, quantities, and the details attendees need.",
  },
  {
    number: "03",
    title: "Organizer dashboard",
    description:
      "Review event statuses, ticket capacity, and saved drafts in one place.",
  },
  {
    number: "04",
    title: "Event discovery",
    description:
      "Approved, published events can be found by people exploring Hadu.",
  },
];

const pricingFaqs = [
  {
    question: "When is the Hadu fee charged?",
    answer:
      `The ${PLATFORM_FEE_PERCENT}% Hadu fee is calculated on eligible paid-ticket orders and deducted from the organizer's proceeds during checkout. It is not added as a separate charge to the buyer.`,
  },
  {
    question: "Do free events have a fee?",
    answer:
      "No. Free events have no Hadu ticketing fee.",
  },
  {
    question: "Are there subscriptions or setup fees?",
    answer:
      "No. The pricing model has no monthly subscription or event setup charge.",
  },
  {
    question: "Who covers the ticketing fee?",
    answer:
      "The organizer covers the Hadu fee through ticket proceeds. Buyers pay the displayed ticket prices; Paystack processing costs are separate and may affect the final settlement.",
  },
  {
    question: "Are ticket sales, payouts, and check-ins available now?",
    answer:
      "Online paid-ticket checkout is available for published events from verified organizers with payout details set up. Paystack processes payments and routes the organizer's share to their configured account. Organizers can manage tickets and check attendees in from the dashboard; earnings and payout history are still in development.",
  },
];

export default function PricingPage() {
  return (
    <>
      <SiteHeader />
      <main className="pricing-page-main">
        <div className="pricing-page-content">
          <section aria-labelledby="pricing-title" className="pricing-hero">
            <div className="pricing-hero-copy">
              <p className="section-kicker">Hadu for organizers</p>
              <h1 id="pricing-title">
                Free to create.
                <br />
                <span>{PLATFORM_FEE_PERCENT}% only when you sell.</span>
              </h1>
              <p>
                Start planning at no cost. For eligible paid-ticket orders, a
                single {PLATFORM_FEE_PERCENT}% Hadu fee is deducted from the
                organizer’s proceeds during checkout.
              </p>
              <div className="pricing-hero-actions">
                <Link className="button-primary" href="/create-event">
                  Start creating an event <span aria-hidden="true">→</span>
                </Link>
                <Link className="button-secondary" href="#pricing-calculator">
                  How payouts work
                </Link>
              </div>
            </div>

            <aside aria-label="Estimate your payout" className="pricing-hero-estimator">
              <PricingCalculator variant="hero" />
            </aside>
            <div className="pricing-hero-footer">
              <ul className="pricing-hero-benefits">
                <li>Free events cost ₦0</li>
                <li>No monthly subscription</li>
                <li>No setup fees</li>
              </ul>
              <p className="pricing-checkout-note">
                Online checkout is available for published events from verified
                organizers with payout details configured.
              </p>
            </div>
          </section>

          <section aria-label="Pricing highlights" className="pricing-highlights">
            <article>
              <span aria-hidden="true">01</span>
              <div>
                <strong>No monthly subscription</strong>
                <p>There is no recurring platform plan.</p>
              </div>
            </article>
            <article>
              <span aria-hidden="true">02</span>
              <div>
                <strong>No setup charge</strong>
                <p>Preparing an event costs nothing.</p>
              </div>
            </article>
            <article>
              <span aria-hidden="true">03</span>
              <div>
                <strong>Free events stay free</strong>
                <p>No Hadu ticket fee applies to free tickets.</p>
              </div>
            </article>
          </section>

          <section
            aria-labelledby="fee-examples-heading"
            className="pricing-section pricing-fee-section"
          >
            <div className="pricing-section-heading">
              <p className="section-kicker">One rate, no surprises</p>
              <h2 id="fee-examples-heading">See how the fee works.</h2>
              <p>
                Hadu charges {PLATFORM_FEE_PERCENT}% of paid-ticket proceeds,
                with no extra fixed charge per ticket.
              </p>
            </div>
            <div className="pricing-table-wrap">
              <table className="pricing-table">
                <caption>
                  Estimated organizer proceeds after the Hadu fee only
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Ticket price</th>
                    <th scope="col">Hadu fee</th>
                    <th scope="col">Estimated proceeds</th>
                  </tr>
                </thead>
                <tbody>
                  {feeExamplePrices.map((price) => {
                    const { estimatedPayoutNgn, haduFeeNgn } =
                      getPricingEstimate(price, 1);
                    return (
                      <tr key={price}>
                        <td>{formatNaira(price)}</td>
                        <td>{formatNaira(haduFeeNgn)}</td>
                        <td>{formatNaira(estimatedPayoutNgn)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="pricing-table-note">
              Estimates exclude refunds and Paystack processing costs. The
              Hadu fee is deducted from the organizer’s proceeds.
            </p>
          </section>

          <section
            aria-labelledby="included-tools-heading"
            className="pricing-section pricing-tools-section"
          >
            <div className="pricing-section-heading">
              <p className="section-kicker">Built for event organizers</p>
              <h2 id="included-tools-heading">
                The tools to get your event ready.
              </h2>
              <p>
                These event-planning tools are available without choosing a
                subscription tier.
              </p>
            </div>
            <div className="pricing-tools-grid">
              {includedTools.map((tool) => (
                <article className="pricing-tool-card" key={tool.number}>
                  <span>{tool.number}</span>
                  <h3>{tool.title}</h3>
                  <p>{tool.description}</p>
                </article>
              ))}
            </div>
          </section>

          <section
            aria-labelledby="pricing-calculator-heading"
            className="pricing-section pricing-calculator-section"
            id="pricing-calculator"
          >
            <div className="pricing-calculator-copy">
              <p className="section-kicker">Plan your ticket revenue</p>
              <h2 id="pricing-calculator-heading">
                Estimate what you could take home.
              </h2>
              <p>
                Enter a ticket price and the number of tickets you expect to
                sell. We’ll estimate gross revenue, the Hadu fee, and the
                remainder.
              </p>
            </div>
            <PricingCalculator />
          </section>

          <section
            aria-labelledby="pricing-faq-heading"
            className="pricing-section pricing-faq-section"
          >
            <div className="pricing-section-heading">
              <p className="section-kicker">Good to know</p>
              <h2 id="pricing-faq-heading">Pricing questions, answered.</h2>
            </div>
            <div className="pricing-faq-list">
              {pricingFaqs.map(({ answer, question }) => (
                <details className="pricing-faq-item" key={question}>
                  <summary>{question}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </section>

          <section className="pricing-final-cta">
            <div>
              <p className="section-kicker">Ready when you are</p>
              <h2>Start putting your event together.</h2>
              <p>
                Create a draft, plan your tickets, and get ready for your
                audience.
              </p>
            </div>
            <Link className="button-primary" href="/create-event">
              Create an event
            </Link>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
