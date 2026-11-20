"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
  EventCategory,
  EventRecord,
  PaginatedEvents,
} from "@/features/events/types";
import { EVENT_CATEGORIES } from "@/features/events/types";
import { getYolaDateKey } from "@/features/events/date-utils";
import { EventCard } from "./event-card";

type EventBrowserProps = {
  events: EventRecord[];
  allEventsMode?: boolean;
  homePreview?: boolean;
  initialPagination?: PaginatedEvents["pagination"];
};

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

export function EventBrowser({
  events,
  allEventsMode = false,
  homePreview = false,
  initialPagination,
}: EventBrowserProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<EventCategory | "All">("All");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [displayedEvents, setDisplayedEvents] = useState(events);
  const [pagination, setPagination] = useState(
    initialPagination ?? {
      page: 1,
      pageSize: events.length,
      total: events.length,
      pages: 1,
    },
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const initialRequest = useRef(true);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const firstEvent = events[0];
    const date = firstEvent ? new Date(firstEvent.startsAt) : new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });

  useEffect(() => {
    if (!allEventsMode) {
      return;
    }
    if (initialRequest.current) {
      initialRequest.current = false;
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoadingMore(true);
      setLoadError(null);
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pagination.pageSize || 50),
      });
      if (query.trim()) params.set("search", query.trim());
      if (category !== "All") params.set("category", category);
      if (selectedDate) params.set("date", selectedDate);

      try {
        const response = await fetch(`/api/v1/events?${params}`, {
          signal: controller.signal,
        });
        const result: unknown = await response.json();
        if (!response.ok || !isEventsResponse(result)) {
          throw new Error(getEventsErrorMessage(result));
        }

        setDisplayedEvents((current) =>
          page === 1 ? result.data : [...current, ...result.data],
        );
        setPagination(result.pagination);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setLoadError(
          error instanceof Error
            ? error.message
            : "Events could not be loaded. Please try again.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoadingMore(false);
        }
      }
    }, query ? 250 : 0);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [
    allEventsMode,
    category,
    page,
    pagination.pageSize,
    query,
    selectedDate,
  ]);

  const eventsToFilter = allEventsMode ? displayedEvents : events;
  const filteredEvents = useMemo(() => {
    if (allEventsMode) {
      return eventsToFilter;
    }
    const normalizedQuery = query.trim().toLowerCase();

    return eventsToFilter.filter((event) => {
      const matchesCategory = category === "All" || event.category === category;
      const matchesDate =
        selectedDate === null || getYolaDateKey(event.startsAt) === selectedDate;
      const searchableText = [
        event.title,
        event.summary,
        event.category,
        event.venue.name,
        event.venue.area,
      ]
        .join(" ")
        .toLowerCase();

      return (
        matchesCategory &&
        matchesDate &&
        (!normalizedQuery || searchableText.includes(normalizedQuery))
      );
    });
  }, [
    allEventsMode,
    category,
    eventsToFilter,
    query,
    selectedDate,
  ]);

  const monthLabel = new Intl.DateTimeFormat("en-NG", {
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(visibleMonth);
  const firstDayOffset = (visibleMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(
    visibleMonth.getFullYear(),
    visibleMonth.getMonth() + 1,
    0,
  ).getDate();
  const calendarCells: Array<number | null> = [
    ...Array.from({ length: firstDayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  const eventDates = new Set(
    eventsToFilter.map((event) => getYolaDateKey(event.startsAt)),
  );
  const eventCount = allEventsMode ? pagination.total : filteredEvents.length;

  function changeMonth(amount: number) {
    setVisibleMonth(
      (month) => new Date(month.getFullYear(), month.getMonth() + amount, 1),
    );
  }

  function selectCalendarDate(day: number) {
    const dateKey = [
      visibleMonth.getFullYear(),
      String(visibleMonth.getMonth() + 1).padStart(2, "0"),
      String(day).padStart(2, "0"),
    ].join("-");
    setPage(1);
    setSelectedDate((current) => (current === dateKey ? null : dateKey));
    setCalendarOpen(false);
  }

  return (
    <section
      className={`discovery${homePreview ? " home-discovery" : ""}${allEventsMode ? " all-events-discovery" : ""}`}
      id="events"
      aria-labelledby="events-title"
    >
      <div className="section-heading">
        <div>
          <p className="section-kicker">The good stuff, close by</p>
          <h2 id="events-title">Find your kind of fun</h2>
        </div>
        {homePreview ? (
          <div className="home-discovery-meta">
            <p className="home-discovery-note">
              Showing the most recently published events.
            </p>
            <Link className="home-discovery-view-all" href="/events">
              View all events
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        ) : (
          <p className="event-count">
            {eventCount} {eventCount === 1 ? "event" : "events"}
          </p>
        )}
      </div>

      <div className="discovery-layout">
        <div className="event-results">
          <label className="search-bar discovery-search">
            <span className="search-icon" aria-hidden="true">
              <SearchIcon />
            </span>
            <input
              type="search"
              aria-label="Search events"
              autoComplete="off"
              placeholder="Search events, categories, or places"
              value={query}
              onChange={(event) => {
                setPage(1);
                setQuery(event.target.value);
              }}
            />
          </label>
          <div className="category-tabs" aria-label="Filter events by category">
            <button
              className="category-tab"
              type="button"
              aria-pressed={category === "All"}
              onClick={() => {
                setPage(1);
                setCategory("All");
              }}
            >
                All events
            </button>
            {EVENT_CATEGORIES.map((item) => (
              <button
                className="category-tab"
                key={item}
                type="button"
                aria-pressed={category === item}
                onClick={() => {
                  setPage(1);
                  setCategory(item);
                }}
              >
                {item}
              </button>
            ))}
          </div>

          {allEventsMode && (
            <div className="calendar-mobile-filter">
              <button
                aria-expanded={calendarOpen}
                className="calendar-mobile-toggle"
                onClick={() => setCalendarOpen((open) => !open)}
                type="button"
              >
                <CalendarIcon />
                <span>{selectedDate ?? "Choose a date"}</span>
                <span aria-hidden="true">{calendarOpen ? "−" : "+"}</span>
              </button>
              {selectedDate && (
                <button
                  className="calendar-mobile-clear"
                  onClick={() => {
                    setPage(1);
                    setSelectedDate(null);
                  }}
                  type="button"
                >
                  Clear
                </button>
              )}
            </div>
          )}

          <div
            aria-busy={loadingMore}
            className={`event-grid${homePreview ? " home-discovery-grid" : ""}`}
            aria-live="polite"
          >
            {filteredEvents.length > 0 ? (
              filteredEvents.map((event) => (
                <EventCard event={event} key={event.id} />
              ))
            ) : (
              <div className="empty-state">
                <h3>No matching events yet</h3>
                <p>Try a different search, date, or category.</p>
              </div>
            )}
          </div>
          {homePreview && (
            <Link
              className="button-secondary home-discovery-view-more"
              href="/events"
            >
              View more
              <span aria-hidden="true">&gt;</span>
            </Link>
          )}
          {allEventsMode && (
            <div className="event-browser-pagination" aria-live="polite">
              {loadError && (
                <p className="auth-error" role="alert">
                  {loadError}
                </p>
              )}
              {pagination.page < pagination.pages && (
                <button
                  className="button-secondary"
                  disabled={loadingMore}
                  onClick={() => setPage((current) => current + 1)}
                  type="button"
                >
                  {loadingMore ? "Loading events…" : "Load more events"}
                </button>
              )}
            </div>
          )}
        </div>

        <aside
          className={`calendar-card${calendarOpen ? " calendar-card-mobile-open" : ""}`}
          aria-label="Filter events by date"
        >
          <div className="calendar-heading">
            <h3>{monthLabel}</h3>
            <div className="calendar-controls">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => changeMonth(-1)}
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => changeMonth(1)}
              >
                ›
              </button>
            </div>
          </div>
          <div className="calendar-grid" aria-label={monthLabel}>
            {WEEKDAYS.map((day, index) => (
              <span className="calendar-weekday" key={`${day}-${index}`}>
                {day}
              </span>
            ))}
            {calendarCells.map((day, index) => {
              if (day === null) {
                return <span className="calendar-day" key={`blank-${index}`} />;
              }

              const dateKey = [
                visibleMonth.getFullYear(),
                String(visibleMonth.getMonth() + 1).padStart(2, "0"),
                String(day).padStart(2, "0"),
              ].join("-");
              const hasEvent = eventDates.has(dateKey);

              return (
                <button
                  aria-label={`${dateKey}${hasEvent ? ", events available" : ""}`}
                  aria-pressed={selectedDate === dateKey}
                  className={`calendar-day${hasEvent ? " has-event" : ""}`}
                  key={dateKey}
                  type="button"
                  onClick={() => selectCalendarDate(day)}
                >
                  {day}
                </button>
              );
            })}
          </div>
          <div className="calendar-filter-note">
            <span>
              {selectedDate ? `Showing ${selectedDate}` : "Select a date"}
            </span>
            {selectedDate && (
              <button
                type="button"
                onClick={() => {
                  setPage(1);
                  setSelectedDate(null);
                }}
              >
                Clear
              </button>
            )}
          </div>
          <p className="calendar-help">
            Dates with published events are marked with a dot.
          </p>
        </aside>
      </div>
    </section>
  );
}

function CalendarIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      <rect height="16" rx="2.5" width="17" x="3.5" y="5" />
      <path d="M7.5 3.5v3m9-3v3M4 9.5h16" />
    </svg>
  );
}

function isEventsResponse(value: unknown): value is PaginatedEvents {
  if (
    typeof value !== "object" ||
    value === null ||
    !("data" in value) ||
    !Array.isArray(value.data) ||
    !("pagination" in value)
  ) {
    return false;
  }

  const pagination = value.pagination;
  return (
    typeof pagination === "object" &&
    pagination !== null &&
    "page" in pagination &&
    typeof pagination.page === "number" &&
    "pageSize" in pagination &&
    typeof pagination.pageSize === "number" &&
    "total" in pagination &&
    typeof pagination.total === "number" &&
    "pages" in pagination &&
    typeof pagination.pages === "number"
  );
}

function getEventsErrorMessage(value: unknown) {
  if (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "object" &&
    value.error !== null &&
    "message" in value.error &&
    typeof value.error.message === "string"
  ) {
    return value.error.message;
  }

  return "Events could not be loaded. Please try again.";
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}
