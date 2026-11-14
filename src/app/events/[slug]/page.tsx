import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { EventPoster } from "@/features/events/components/event-poster";
import { ShareButton } from "@/features/events/components/share-button";
import {
  formatEventDate,
  formatEventTime,
  formatNaira,
} from "@/features/events/date-utils";
import { getPublishedEventBySlug } from "@/server/events/service";

type EventPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: EventPageProps): Promise<Metadata> {
  const { slug } = await params;
  const title = slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  return {
    title,
    description: `Event details, venue, dates, and ticket information for ${title} in Yola.`,
    openGraph: {
      title,
      description: `Discover ${title} in Yola.`,
      type: "website",
    },
  };
}

export default async function EventPage({ params }: EventPageProps) {
  await connection();
  const { slug } = await params;
  const event = await getPublishedEventBySlug(slug);

  if (!event) {
    notFound();
  }

  const lowestPrice = event.ticketTypes.length
    ? Math.min(...event.ticketTypes.map((ticket) => ticket.price))
    : null;

  return (
    <>
      <div className="preview-note">
        <span aria-hidden="true" />
        Preview mode — this is a sample event, not a live listing.
      </div>
      <SiteHeader />
      <main className="event-detail">
        <Link className="back-link" href="/">
          <span aria-hidden="true">←</span> Back to events
        </Link>
        <div className="detail-layout">
          <div>
            <EventPoster event={event} className="detail-poster" />
            <div className="detail-content">
              <p className="event-card-meta">
                <span>{event.category}</span>
                <span>Sample event</span>
              </p>
              <h1>{event.title}</h1>
              <p className="detail-summary">{event.description}</p>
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
                    <SparkIcon />
                  </span>
                  <div>
                    <span>Hosted by</span>
                    <strong>{event.organizerName}</strong>
                  </div>
                </li>
                {(event.contactEmail || event.contactPhone) && (
                  <li className="detail-fact">
                    <span className="fact-icon" aria-hidden="true">
                      <ContactIcon />
                    </span>
                    <div>
                      <span>Contact</span>
                      {event.contactEmail && (
                        <a href={`mailto:${event.contactEmail}`}>
                          {event.contactEmail}
                        </a>
                      )}
                      {event.contactPhone && (
                        <a href={`tel:${event.contactPhone}`}>
                          {event.contactPhone}
                        </a>
                      )}
                    </div>
                  </li>
                )}
              </ul>
              <ShareButton
                title={event.title}
                text={`Take a look at ${event.title} in Yola.`}
                path={`/events/${event.slug}`}
              />
            </div>
          </div>
          <aside className="ticket-panel" aria-label="Ticket options">
            <div className="ticket-panel-top">
              <strong>Tickets</strong>
              <span>Sample prices</span>
            </div>
            <ul className="ticket-types">
              {event.ticketTypes.map((ticket) => (
                <li key={ticket.name}>
                  <span>{ticket.name}</span>
                  <strong>
                    {ticket.price === 0 ? "Free" : formatNaira(ticket.price)}
                  </strong>
                </li>
              ))}
            </ul>
            <button className="button-primary" disabled type="button">
              Ticket sales are not open yet
            </button>
            <p className="ticket-note">
              Checkout and payment are not enabled in this product preview.
            </p>
            <p className="ticket-note">
              {lowestPrice === null
                ? "Ticket options coming soon"
                : `From ${lowestPrice === 0 ? "Free" : formatNaira(lowestPrice)}`}{" "}
              · No account needed to attend
            </p>
          </aside>
        </div>
      </main>
      <SiteFooter />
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

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="m12 2 1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9L12 2ZM19 15l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3Z" />
    </svg>
  );
}

function ContactIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}
