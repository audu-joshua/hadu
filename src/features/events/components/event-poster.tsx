import type { EventRecord } from "@/features/events/types";
import Image from "next/image";

type EventPosterProps = {
  event: Pick<
    EventRecord,
    "title" | "posterTheme" | "posterEyebrow" | "posterTitle" | "posterImageUrl"
  >;
  className?: string;
  badge?: string;
};

export function EventPoster({
  event,
  className = "",
  badge = "Sample event",
}: EventPosterProps) {
  const hasImage = Boolean(event.posterImageUrl);

  return (
    <div
      className={`event-poster poster-${event.posterTheme}${hasImage ? " has-poster-image" : ""} ${className}`.trim()}
      aria-label={`Event artwork for ${event.title}`}
      role="img"
    >
      {hasImage && event.posterImageUrl && (
        <Image
          alt=""
          className="poster-upload-image"
          fill
          sizes="(max-width: 720px) 100vw, 680px"
          src={event.posterImageUrl}
          unoptimized
        />
      )}
      {!hasImage && (
        <>
          <span className="poster-demo">{badge}</span>
          <span className="poster-orb" aria-hidden="true" />
          <span className="poster-graphic" aria-hidden="true" />
          <span className="poster-type">
            <small>{event.posterEyebrow}</small>
            {event.posterTitle.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </span>
        </>
      )}
    </div>
  );
}
