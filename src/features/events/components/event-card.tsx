import Link from "next/link";
import { formatEventDate, formatNaira } from "@/features/events/date-utils";
import type { EventRecord } from "@/features/events/types";
import { EventPoster } from "./event-poster";

export function EventCard({ event }: { event: EventRecord }) {
  const lowestPrice = event.ticketTypes.length
    ? Math.min(...event.ticketTypes.map((ticket) => ticket.price))
    : null;

  return (
    <article className="event-card">
      <Link
        className="event-card-link"
        href={`/events/${event.slug}`}
        aria-label={`View ${event.title} details`}
      >
        <EventPoster event={event} />
        <div className="event-card-body">
          <div className="event-card-meta">
            <span>{event.category}</span>
            <span>{formatEventDate(event.startsAt)}</span>
          </div>
          <h3>{event.title}</h3>
          <p className="event-card-location">
            <LocationIcon />
            {event.venue.area}, Yola
          </p>
          <div className="event-card-bottom">
            <span className="event-price">
              {lowestPrice === null ? (
                <strong>Tickets coming soon</strong>
              ) : (
                <>
                  From{" "}
                  <strong>
                    {lowestPrice === 0 ? "Free" : formatNaira(lowestPrice)}
                  </strong>
                </>
              )}
            </span>
            <span className="event-arrow" aria-hidden="true">
              ↗
            </span>
          </div>
        </div>
      </Link>
    </article>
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
