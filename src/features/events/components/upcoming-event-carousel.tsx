"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import styles from "./upcoming-event-carousel.module.css";
import { AppLoader } from "@/components/app-loader";
import { formatEventDate, formatNaira } from "@/features/events/date-utils";
import type { EventRecord } from "@/features/events/types";

export function UpcomingEventCarousel({
  events,
  loading = false,
  variant = "home",
}: {
  events: EventRecord[];
  loading?: boolean;
  variant?: "home" | "featured";
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const featuredEvents = variant === "featured" ? events.slice(0, 3) : events;

  function scrollToSlide(index: number) {
    const track = trackRef.current;
    const slide = track?.children.item(index);
    if (!track || !(slide instanceof HTMLElement)) {
      return;
    }

    track.scrollTo({
      left:
        track.scrollLeft +
        slide.getBoundingClientRect().left -
        track.getBoundingClientRect().left,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }

  if (featuredEvents.length === 0) {
    if (variant === "featured") {
      return (
        <div className={styles.featuredEmpty}>
          {loading && (
            <AppLoader
              className="hero-event-loader"
              label="Finding upcoming events"
              size="small"
              variant="dark"
            />
          )}
          <strong>
            {loading
              ? "Finding events worth getting out for…"
              : "Your next event could be featured here."}
          </strong>
          {!loading && <Link href="/create-event">Create an event</Link>}
        </div>
      );
    }

    if (variant === "home") {
      return (
        <div className="home-event-showcase">
          <div className="home-event-heading">
            <p>Latest on Hadu</p>
            <Link href="/events">See all events <span aria-hidden="true">→</span></Link>
          </div>
          <div className={`home-event-empty${loading ? ` ${styles.loadingEmpty}` : ""}`}>
            {loading ? (
              <AppLoader
                className="hero-event-loader"
                label="Finding upcoming events"
                size="small"
                variant="dark"
              />
            ) : (
              <>
                <strong>Your next great plan is on its way.</strong>
                <Link href="/events">Explore events</Link>
              </>
            )}
          </div>
          <div className="home-event-dots" aria-hidden="true">
            <span className="is-active" />
            <span />
            <span />
            <span />
          </div>
        </div>
      );
    }

    return (
      <div className={`hero-event-empty${variant === "featured" ? " is-featured" : ""}`}>
        {loading && (
          <AppLoader
            className="hero-event-loader"
            label="Finding upcoming events"
            size="small"
            variant="dark"
          />
        )}
        <span>Upcoming events</span>
        <strong>
          {loading
            ? "Finding events worth getting out for…"
            : "Your next event could be featured here."}
        </strong>
        {!loading && (
          <Link href="/create-event">Create an event</Link>
        )}
      </div>
    );
  }

  if (variant === "featured") {
    return (
      <div className={styles.featuredCarousel}>
        <div
          aria-label="Recently published events"
          aria-roledescription="carousel"
          className={styles.featuredTrack}
          onScroll={(event) => {
            const track = event.currentTarget;
            const slides = Array.from(track.children);
            const nearestIndex = slides.reduce(
              (nearest, slide, index) => {
                if (!(slide instanceof HTMLElement)) {
                  return nearest;
                }
                const distance = Math.abs(
                  slide.getBoundingClientRect().left -
                    track.getBoundingClientRect().left,
                );
                return distance < nearest.distance
                  ? { index, distance }
                  : nearest;
              },
              { index: 0, distance: Number.POSITIVE_INFINITY },
            ).index;
            setActiveIndex((current) =>
              current === nearestIndex ? current : nearestIndex,
            );
          }}
          ref={trackRef}
          role="region"
        >
          {featuredEvents.map((event, index) => {
            const lowestPrice = event.ticketTypes.length
              ? Math.min(...event.ticketTypes.map((ticket) => ticket.price))
              : null;

            return (
              <Link
                aria-label={`View ${event.title} event`}
                aria-roledescription="slide"
                className={styles.featuredCard}
                href={`/events/${event.slug}`}
                key={event.id}
              >
                <span className={`${styles.featuredPoster} poster-${event.posterTheme}`}>
                  {event.posterImageUrl ? (
                    <Image
                      alt=""
                      className={styles.featuredImage}
                      fill
                      priority={index === 0}
                      sizes="(max-width: 760px) 86vw, (max-width: 1100px) 40vw, 360px"
                      src={event.posterImageUrl}
                      unoptimized
                    />
                  ) : (
                    <span className={styles.featuredPosterType}>
                      {event.posterTitle.slice(0, 2).join(" ")}
                    </span>
                  )}
                  <span className={styles.featuredCategory}>
                    {event.category}
                  </span>
                  <span aria-hidden="true" className={styles.featuredTicketMark}>
                    HADU
                    <span>{formatEventDate(event.startsAt)}</span>
                  </span>
                </span>
                <span className={styles.featuredDetails}>
                  <span className={styles.featuredDate}>
                    {formatEventDate(event.startsAt)} · {event.venue.area}
                  </span>
                  <strong className={styles.featuredTitle}>{event.title}</strong>
                  <span className={styles.featuredVenue}>
                    {event.venue.name}, Yola
                  </span>
                  <span className={styles.featuredPrice}>
                    {lowestPrice === null
                      ? "Tickets coming soon"
                      : lowestPrice === 0
                        ? "Free entry"
                        : `From ${formatNaira(lowestPrice)}`}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>

        {featuredEvents.length > 1 && (
          <div className={styles.featuredControls}>
            <div className={styles.featuredDots} aria-label="Choose an event">
              {featuredEvents.map((event, index) => (
                <button
                  aria-current={index === activeIndex ? "true" : undefined}
                  aria-label={`Show event ${index + 1}: ${event.title}`}
                  className={index === activeIndex ? styles.activeDot : ""}
                  key={event.id}
                  onClick={() => scrollToSlide(index)}
                  type="button"
                />
              ))}
            </div>
            <div className={styles.featuredArrows}>
              <button
                aria-label="Previous event"
                onClick={() =>
                  scrollToSlide(
                    activeIndex === 0
                      ? featuredEvents.length - 1
                      : activeIndex - 1,
                  )
                }
                type="button"
              >
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                  <path d="M16 10H4m6 6-6-6 6-6" />
                </svg>
              </button>
              <button
                aria-label="Next event"
                onClick={() =>
                  scrollToSlide((activeIndex + 1) % featuredEvents.length)
                }
                type="button"
              >
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                  <path d="M4 10h12m-6-6 6 6-6 6" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (variant === "home") {
    return (
      <div className="home-event-showcase">
        <div className="home-event-heading">
          <p>Latest on Hadu</p>
          <Link href="/events">See all events <span aria-hidden="true">→</span></Link>
        </div>
        <div
          aria-label="Latest events"
          aria-roledescription="carousel"
          className="home-event-track"
          onScroll={(event) => {
            const track = event.currentTarget;
            const firstSlide = track.firstElementChild;
            if (!(firstSlide instanceof HTMLElement)) {
              return;
            }
            const gap = Number.parseFloat(
              window.getComputedStyle(track).columnGap,
            );
            const stride = firstSlide.getBoundingClientRect().width + (gap || 0);
            const index = Math.min(
              featuredEvents.length - 1,
              Math.round(track.scrollLeft / stride),
            );
            setActiveIndex((current) => (current === index ? current : index));
          }}
          ref={trackRef}
          role="region"
        >
          {featuredEvents.map((event, index) => {
            const lowestPrice = event.ticketTypes.length
              ? Math.min(...event.ticketTypes.map((ticket) => ticket.price))
              : null;

            return (
              <Link
                aria-label={`View ${event.title} event`}
                aria-roledescription="slide"
                className={`home-event-card poster-${event.posterTheme}`}
                href={`/events/${event.slug}`}
                key={event.id}
              >
                <span className="home-event-artwork">
                  {event.posterImageUrl ? (
                    <Image
                      alt=""
                      className="home-event-image"
                      fill
                      priority={index === 0}
                      sizes="(max-width: 720px) 88vw, 260px"
                      src={event.posterImageUrl}
                      unoptimized
                    />
                  ) : (
                    <span className="home-event-photo-placeholder">
                      Event photo
                    </span>
                  )}
                  <span className="home-event-category">{event.category}</span>
                </span>
                <span className="home-event-details">
                  <strong className="home-event-venue">
                    {formatEventDate(event.startsAt)} · {event.venue.area}, Yola
                  </strong>
                  <span className="home-event-price">
                    {lowestPrice === null
                      ? "Tickets coming soon"
                      : lowestPrice === 0
                        ? "Free"
                        : `From ${formatNaira(lowestPrice)}`}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
        <div className="home-event-controls">
          <div className="home-event-dots" aria-label="Choose an event">
            {featuredEvents.map((event, index) => (
              <button
                aria-current={index === activeIndex ? "true" : undefined}
                aria-label={`Show event ${index + 1}: ${event.title}`}
                className={index === activeIndex ? "is-active" : ""}
                key={event.id}
                onClick={() => scrollToSlide(index)}
                type="button"
              />
            ))}
          </div>
          <div className="home-event-arrows">
            <button
              aria-label="Previous event"
              onClick={() =>
                scrollToSlide(
                  activeIndex === 0
                    ? featuredEvents.length - 1
                    : activeIndex - 1,
                )
              }
              type="button"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                <path d="M16 10H4m6 6-6-6 6-6" />
              </svg>
            </button>
            <button
              aria-label="Next event"
              onClick={() => scrollToSlide((activeIndex + 1) % featuredEvents.length)}
              type="button"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                <path d="M4 10h12m-6-6 6 6-6 6" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`hero-event-carousel${variant === "featured" ? " is-featured" : ""}`}>
      <div
        aria-label="Upcoming events"
        aria-roledescription="carousel"
        className="hero-event-track"
        onScroll={(event) => {
          const track = event.currentTarget;
          if (track.clientWidth === 0) {
            return;
          }
          const index = Math.min(
            featuredEvents.length - 1,
            Math.round(track.scrollLeft / track.clientWidth),
          );
          setActiveIndex((current) => (current === index ? current : index));
        }}
        ref={trackRef}
        role="region"
      >
        {featuredEvents.map((event, index) => {
          const lowestPrice = event.ticketTypes.length
            ? Math.min(...event.ticketTypes.map((ticket) => ticket.price))
            : null;

          return (
            <Link
              aria-label={`View ${event.title} event`}
              aria-roledescription="slide"
              className={`hero-event-slide poster-${event.posterTheme}`}
              href={`/events/${event.slug}`}
              key={event.id}
            >
              {event.posterImageUrl && (
                <Image
                  alt=""
                  className="hero-event-image"
                  fill
                  priority={index === 0}
                  sizes="(max-width: 720px) 90vw, 440px"
                  src={event.posterImageUrl}
                  unoptimized
                />
              )}
              <span aria-hidden="true" className="hero-event-scrim" />
              <div className="hero-event-content">
                <span className="hero-event-meta">
                  <span>{event.category}</span>
                  <span>{formatEventDate(event.startsAt)}</span>
                </span>
                <strong className="hero-event-title">{event.title}</strong>
                <span className="hero-event-venue">
                  {event.venue.area}, Yola
                  <span aria-hidden="true"> · </span>
                  {lowestPrice === null
                    ? "Tickets coming soon"
                    : lowestPrice === 0
                      ? "Free"
                      : `From ${formatNaira(lowestPrice)}`}
                </span>
              </div>
              <span aria-hidden="true" className="hero-event-arrow">
                <svg viewBox="0 0 20 20" fill="none">
                  <path d="M4 10h12M10 4l6 6-6 6" />
                </svg>
              </span>
            </Link>
          );
        })}
      </div>

      {featuredEvents.length > 1 && (
        <div className="hero-event-controls">
          <div className="hero-event-dots" aria-label="Choose an event">
            {featuredEvents.map((event, index) => (
              <button
                aria-current={index === activeIndex ? "true" : undefined}
                aria-label={`Show event ${index + 1}: ${event.title}`}
                className={`hero-event-dot${index === activeIndex ? " is-active" : ""}`}
                key={event.id}
                onClick={() => scrollToSlide(index)}
                type="button"
              />
            ))}
          </div>
          <div className="hero-event-arrows">
            <button
              aria-label="Previous event"
              onClick={() =>
                scrollToSlide(
                  activeIndex === 0
                    ? featuredEvents.length - 1
                    : activeIndex - 1,
                )
              }
              type="button"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                <path d="M16 10H4m6 6-6-6 6-6" />
              </svg>
            </button>
            <button
              aria-label="Next event"
              onClick={() =>
                scrollToSlide((activeIndex + 1) % featuredEvents.length)
              }
              type="button"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                <path d="M4 10h12m-6-6 6 6-6 6" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
