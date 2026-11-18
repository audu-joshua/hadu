import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { EventPoster } from "@/features/events/components/event-poster";
import { EventTicketSheet } from "@/features/events/components/event-ticket-sheet";
import { ShareButton } from "@/features/events/components/share-button";
import { TicketCheckout } from "@/features/events/components/ticket-checkout";
import {
  formatEventDate,
  formatEventTime,
  formatNaira,
} from "@/features/events/date-utils";
import { getPublishedEventBySlug } from "@/server/events/service";
import { getPaystackMode } from "@/server/payments/paystack-mode";

const getCachedPublishedEventBySlug = cache(getPublishedEventBySlug);
const socialImage = "/hadu-brand-assets%20(1)/5-social/og-image-1200x630.png";

type EventPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: EventPageProps): Promise<Metadata> {
  const { slug } = await params;
  await connection();
  const event = await getCachedPublishedEventBySlug(slug);
  const title =
    event?.title ??
    slug
      .split("-")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  const description =
    event?.summary ??
    `Event details, venue, dates, and ticket information for ${title} in Yola.`;
  const image = event?.posterImageUrl ?? socialImage;
  const imageAlt = event?.posterImageUrl
    ? `Event poster for ${title}`
    : "hadu. | Discover. Connect. Create.";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: image, alt: imageAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function EventPage({ params }: EventPageProps) {
  await connection();
  const { slug } = await params;
  const event = await getCachedPublishedEventBySlug(slug);

  if (!event) {
    notFound();
  }

  const lowestPrice = event.ticketTypes.length
    ? Math.min(...event.ticketTypes.map((ticket) => ticket.price))
    : null;
  const ticketPriceLabel =
    lowestPrice === null
      ? "See ticket options"
      : lowestPrice === 0
        ? "Free"
        : `From ${formatNaira(lowestPrice)}`;

  return (
    <>
      {event.isDemo && (
        <div className="preview-note">
          <span aria-hidden="true" />
          Preview mode — this is a sample event, not a live listing.
        </div>
      )}
      <SiteHeader />
      <main className="event-detail event-detail-editorial">
        <div className="event-detail-topline">
          <Link className="back-link" href="/events">
            <span aria-hidden="true" className="back-link-icon">
              <ChevronLeftIcon />
            </span>
            All events
          </Link>
          <span>HADU / EVENT NOTES</span>
        </div>

        <section aria-labelledby="event-title" className="event-detail-hero">
          <div aria-hidden="true" className="event-detail-hero-art">
            <EventPoster
              badge=""
              className="event-detail-artwork"
              event={event}
            />
          </div>
          <span aria-hidden="true" className="event-detail-hero-shade" />
          <div className="event-detail-hero-copy">
            <p className="event-detail-eyebrow">
              <span>{event.category}</span>
              <span>{event.isDemo ? "Preview listing" : "Yola, Adamawa"}</span>
            </p>
            <h1 id="event-title">{event.title}</h1>
            <p className="event-detail-hero-summary">{event.summary}</p>
            <div className="event-detail-hero-facts">
              <p>
                <span aria-hidden="true" className="event-detail-hero-fact-icon">
                  <CalendarIcon />
                </span>
                <span>
                  {formatEventDate(event.startsAt)} ·{" "}
                  {formatEventTime(event.startsAt)}
                </span>
              </p>
              <p>
                <span aria-hidden="true" className="event-detail-hero-fact-icon">
                  <LocationIcon />
                </span>
                <span>
                  {event.venue.name}, {event.venue.area}
                </span>
              </p>
            </div>
            <div className="event-detail-hero-actions">
              <ShareButton
                title={event.title}
                text={`Take a look at ${event.title} in Yola.`}
                path={`/events/${event.slug}`}
              />
            </div>
          </div>
          <span className="event-detail-hero-index">HADU · 01</span>
        </section>

        <div className="event-detail-content-grid">
          <div className="event-detail-main">
            <section
              aria-labelledby="event-about-heading"
              className="event-detail-about"
            >
              <p className="section-kicker">Before you go</p>
              <h2 id="event-about-heading">What it’s about</h2>
              <p>{event.description}</p>
            </section>

            <section
              aria-labelledby="event-details-heading"
              className="event-detail-information"
            >
              <div className="event-detail-section-heading">
                <p className="section-kicker">The useful details</p>
                <h2 id="event-details-heading">Make the plan.</h2>
              </div>
              <ul className="detail-facts">
                <li className="detail-fact">
                  <span className="fact-icon" aria-hidden="true">
                    <CalendarIcon />
                  </span>
                  <div>
                    <span>Date and time</span>
                    <strong>
                      {formatEventDate(event.startsAt)} ·{" "}
                      {formatEventTime(event.startsAt)}
                      {event.endsAt && (
                        <>
                          {" – "}
                          {formatEventDate(event.endsAt) !==
                            formatEventDate(event.startsAt) && (
                            <>{formatEventDate(event.endsAt)} · </>
                          )}
                          {formatEventTime(event.endsAt)}
                        </>
                      )}
                    </strong>
                  </div>
                </li>
                <li className="detail-fact">
                  <span className="fact-icon" aria-hidden="true">
                    <LocationIcon />
                  </span>
                  <div>
                    <span>Location</span>
                    <strong>
                      {event.venue.name}, {event.venue.area}, Yola
                    </strong>
                  </div>
                </li>
                <li className="detail-fact">
                  <span className="fact-icon" aria-hidden="true">
                    <PersonIcon />
                  </span>
                  <div>
                    <span>Hosted by</span>
                    <strong>{event.organizerName}</strong>
                  </div>
                </li>
                {event.contactEmail && (
                  <li className="detail-fact">
                    <span className="fact-icon" aria-hidden="true">
                      <MailIcon />
                    </span>
                    <div>
                      <span>Contact email</span>
                      <a href={`mailto:${event.contactEmail}`}>
                        {event.contactEmail}
                      </a>
                    </div>
                  </li>
                )}
                {event.contactPhone && (
                  <li className="detail-fact">
                    <span className="fact-icon" aria-hidden="true">
                      <PhoneIcon />
                    </span>
                    <div>
                      <span>Contact phone</span>
                      <a href={`tel:${event.contactPhone}`}>
                        {event.contactPhone}
                      </a>
                    </div>
                  </li>
                )}
              </ul>
            </section>
          </div>
        </div>
      </main>
      <EventTicketSheet
        eventTitle={event.title}
        priceLabel={ticketPriceLabel}
      >
        <div className="ticket-panel event-ticket-panel">
          <div className="ticket-panel-top">
            <div>
              <span className="section-kicker">Your way in</span>
              <strong>Choose your ticket</strong>
            </div>
            <span>{event.isDemo ? "Preview" : "Secure checkout"}</span>
          </div>
          {event.isDemo ? (
            <>
              <ul className="ticket-types">
                {event.ticketTypes.map((ticket) => (
                  <li key={ticket.name}>
                    <span>{ticket.name}</span>
                    <strong>
                      {ticket.price === 0
                        ? "Free"
                        : formatNaira(ticket.price)}
                    </strong>
                  </li>
                ))}
              </ul>
              <button className="button-primary" disabled type="button">
                Ticket sales are not open yet
              </button>
              <p className="ticket-note">
                Checkout is not enabled for sample events.
              </p>
              <p className="ticket-note">
                {ticketPriceLabel} · No account needed to attend
              </p>
            </>
          ) : (
            <TicketCheckout
              eventId={event.id}
              isTestMode={getPaystackMode(process.env.VERCEL_ENV) === "test"}
              payoutReady={event.payoutReady}
              ticketTypes={event.ticketTypes}
            />
          )}
        </div>
      </EventTicketSheet>
      <SiteFooter />
      <div aria-hidden="true" className="event-ticket-footer-clearance" />
    </>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
      <path d="M7.5 3.5v3M16.5 3.5v3M4 9.5h16M8 13h3M8 16.5h3" />
    </svg>
  );
}

function LocationIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M20 10.1c0 5.2-8 11-8 11s-8-5.8-8-11a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

function PersonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M7.2 3.5H5a2 2 0 0 0-2 2c0 8.6 7 15.5 15.5 15.5a2 2 0 0 0 2-2v-2.2l-4.1-1.5-2 2a13.6 13.6 0 0 1-6.7-6.7l2-2-1.5-4.1Z" />
    </svg>
  );
}

function ChevronLeftIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m12.5 4.5-5.5 5.5 5.5 5.5" />
    </svg>
  );
}
