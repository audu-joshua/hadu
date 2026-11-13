import type { EventRecord } from "@/features/events/types";

type EventPosterProps = {
  event: EventRecord;
  className?: string;
};

export function EventPoster({ event, className = "" }: EventPosterProps) {
  return (
    <div
      className={`event-poster poster-${event.posterTheme} ${className}`.trim()}
      aria-label={`Sample event artwork for ${event.title}`}
      role="img"
    >
      <span className="poster-demo">Sample event</span>
      <span className="poster-orb" aria-hidden="true" />
      <span className="poster-graphic" aria-hidden="true" />
      <span className="poster-type">
        <small>{event.posterEyebrow}</small>
        {event.posterTitle.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </span>
    </div>
  );
}
