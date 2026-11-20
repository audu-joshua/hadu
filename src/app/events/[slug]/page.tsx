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
import styles from "./event-detail.module.css";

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
      <main className={`event-detail ${styles.page}`}>
        <section aria-labelledby="event-title" className={styles.hero}>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>
              <span>{event.category}</span>
              <span>{event.isDemo ? "Preview listing" : "Yola, Adamawa"}</span>
            </p>
            <h1 id="event-title">{event.title}</h1>
          </div>
          <div className={styles.poster}>
            <EventPoster badge="" className={styles.posterArtwork} event={event} />
            <Link
              aria-label="Back to all events"
              className={styles.posterBack}
              href="/events"
            >
              <ChevronLeftIcon />
            </Link>
            <div className={styles.posterActions}>
              <ShareButton
                iconOnly
                showWhatsApp={false}
                title={event.title}
                text={`Take a look at ${event.title} in Yola.`}
                path={`/events/${event.slug}`}
              />
            </div>
          </div>
        </section>

        <section className={styles.eventFacts} aria-label="Event information">
          <div className={styles.eventFact}>
            <span className={styles.factIcon} aria-hidden="true">
              <CalendarIcon />
            </span>
            <div className={styles.eventFactCopy}>
              <span className={styles.factLabel}>Date and time</span>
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
              <a
                className={styles.inlineFactLink}
                href={getGoogleCalendarUrl(event)}
                rel="noreferrer"
                target="_blank"
              >
                Add to calendar
              </a>
            </div>
          </div>
          <div className={styles.eventFact}>
            <span className={styles.factIcon} aria-hidden="true">
              <LocationIcon />
            </span>
            <div className={styles.eventFactCopy}>
              <span className={styles.factLabel}>Location</span>
              <strong>
                {event.venue.name}, {event.venue.area}, Yola
              </strong>
              <a
                className={styles.inlineFactLink}
                href={getGoogleMapsUrl(event.venue)}
                rel="noreferrer"
                target="_blank"
              >
                Get directions
              </a>
            </div>
          </div>
          <div className={styles.eventFact}>
            <span className={styles.factIcon} aria-hidden="true">
              <PersonIcon />
            </span>
            <div className={styles.eventFactCopy}>
              <span className={styles.factLabel}>Hosted by</span>
              <strong>{event.organizerName}</strong>
            </div>
          </div>
        </section>

        <div className={styles.shareRow}>
          <ShareButton
            title={event.title}
            text={`Take a look at ${event.title} in Yola.`}
            path={`/events/${event.slug}`}
          />
        </div>

        <div className={styles.content}>
          <div className={styles.mainContent}>
            <section
              aria-labelledby="event-about-heading"
              className={styles.aboutCard}
            >
              <h2 id="event-about-heading">About this event</h2>
              <p>{event.description}</p>
            </section>

            <section className={styles.mobileTickets} aria-labelledby="tickets-heading">
              <h2 id="tickets-heading">Tickets</h2>
              <ul>
                {event.ticketTypes.map((ticket) => {
                  const available =
                    ticket.availableQuantity ?? ticket.quantity;
                  return (
                    <li key={ticket.name}>
                      <div>
                        <strong>{ticket.name}</strong>
                        <span>
                          {available.toLocaleString("en-NG")} available ·{" "}
                          {ticket.minPerOrder}–{ticket.maxPerOrder} per order
                        </span>
                      </div>
                      <strong>
                        {ticket.price === 0
                          ? "Free"
                          : formatNaira(ticket.price)}
                      </strong>
                    </li>
                  );
                })}
              </ul>
            </section>

            {(event.contactEmail || event.contactPhone) && (
              <section className={styles.organizerCard} aria-labelledby="organizer-heading">
                <h2 id="organizer-heading">Questions? Contact the organiser</h2>
                <p>Hosted by {event.organizerName}</p>
                <div className={styles.contactActions}>
                  {event.contactPhone && (
                    <>
                      <a href={`tel:${event.contactPhone}`}>
                        <PhoneIcon />
                        Call
                      </a>
                      <a
                        href={`https://wa.me/${event.contactPhone.replace(/\D/g, "")}`}
                        rel="noreferrer"
                        target="_blank"
                      >
                        <WhatsAppIcon />
                        WhatsApp
                      </a>
                    </>
                  )}
                  {event.contactEmail && (
                    <a href={`mailto:${event.contactEmail}`}>
                      <MailIcon />
                      Email
                    </a>
                  )}
                </div>
              </section>
            )}
          </div>

          <aside className={styles.ticketAside} aria-label="Event tickets">
            <EventTicketSheet
              desktopTickets={event.ticketTypes.map((ticket) => ({
                name: ticket.name,
                priceLabel:
                  ticket.price === 0 ? "Free" : formatNaira(ticket.price),
              }))}
              eventTitle={event.title}
              isDemo={event.isDemo}
              priceLabel={ticketPriceLabel}
            >
              <div className="ticket-panel event-ticket-panel">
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
                    payoutReady={event.payoutReady}
                    ticketTypes={event.ticketTypes}
                  />
                )}
              </div>
            </EventTicketSheet>
          </aside>
        </div>
      </main>
      <SiteFooter />
      <div aria-hidden="true" className={styles.footerClearance} />
    </>
  );
}

function getGoogleCalendarUrl(event: {
  title: string;
  summary: string;
  startsAt: string;
  endsAt: string | null;
  venue: { name: string; area: string };
}) {
  const start = new Date(event.startsAt);
  const end = event.endsAt
    ? new Date(event.endsAt)
    : new Date(start.getTime() + 60 * 60 * 1000);
  const formatTimestamp = (date: Date) =>
    date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${formatTimestamp(start)}/${formatTimestamp(end)}`,
    details: event.summary,
    location: `${event.venue.name}, ${event.venue.area}, Yola`,
  });

  return `https://calendar.google.com/calendar/render?${params}`;
}

function getGoogleMapsUrl(venue: { name: string; area: string }) {
  const query = `${venue.name}, ${venue.area}, Yola`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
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

function WhatsAppIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="M20 11.7a8 8 0 0 1-11.8 7L4 20l1.3-4A8 8 0 1 1 20 11.7Z" />
      <path d="M9 8.5c.3-.6.7-.5 1-.1l.8 1.2c.2.3.1.6-.2.9l-.5.5c.5 1 1.3 1.8 2.4 2.3l.5-.6c.2-.3.5-.4.8-.2l1.3.6c.4.2.5.6.2 1-.4.6-1.1 1-1.8 1-2.1-.1-5.3-2.8-5.5-5-.1-.6.3-1.2 1-1.6Z" />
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
