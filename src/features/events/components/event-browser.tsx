"use client";

import { useMemo, useState } from "react";
import type { EventCategory, EventRecord } from "@/features/events/types";
import { EVENT_CATEGORIES } from "@/features/events/types";
import { getYolaDateKey } from "@/features/events/date-utils";
import { EventCard } from "./event-card";

type EventBrowserProps = {
  events: EventRecord[];
};

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

export function EventBrowser({ events }: EventBrowserProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<EventCategory | "All">("All");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const firstEvent = events[0];
    const date = firstEvent ? new Date(firstEvent.startsAt) : new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });

  const filteredEvents = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return events.filter((event) => {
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
  }, [category, events, query, selectedDate]);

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
  const eventDates = new Set(events.map((event) => getYolaDateKey(event.startsAt)));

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
    setSelectedDate((current) => (current === dateKey ? null : dateKey));
  }

  return (
    <section className="discovery" id="events" aria-labelledby="events-title">
      <div className="section-heading">
        <div>
          <p className="section-kicker">The good stuff, close by</p>
          <h2 id="events-title">Find your kind of fun</h2>
        </div>
        <p className="event-count">
          {filteredEvents.length} sample{" "}
          {filteredEvents.length === 1 ? "event" : "events"}
        </p>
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
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="category-tabs" aria-label="Filter events by category">
            <button
              className="category-tab"
              type="button"
              aria-pressed={category === "All"}
              onClick={() => setCategory("All")}
            >
              All events
            </button>
            {EVENT_CATEGORIES.map((item) => (
              <button
                className="category-tab"
                key={item}
                type="button"
                aria-pressed={category === item}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="event-grid" aria-live="polite">
            {filteredEvents.length > 0 ? (
              filteredEvents.map((event) => (
                <EventCard event={event} key={event.id} />
              ))
            ) : (
              <div className="empty-state">
                <h3>No matching events yet</h3>
                <p>Try another date or category to explore the sample listings.</p>
              </div>
            )}
          </div>
        </div>

        <aside className="calendar-card" aria-label="Filter events by date">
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
              <span
                className="calendar-weekday"
                key={`${day}-${index}`}
              >
                {day}
              </span>
            ))}
            {calendarCells.map((day, index) => {
              if (day === null) {
                return (
                  <span
                    className="calendar-day"
                    key={`blank-${index}`}
                  />
                );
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
            <span>{selectedDate ? `Showing ${selectedDate}` : "Select a date"}</span>
            {selectedDate && (
              <button type="button" onClick={() => setSelectedDate(null)}>
                Clear
              </button>
            )}
          </div>
          <p className="calendar-help">
            Dates with sample events are marked with a dot.
          </p>
        </aside>
      </div>
    </section>
  );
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
