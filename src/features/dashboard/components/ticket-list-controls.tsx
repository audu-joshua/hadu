"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useTransition,
  type FormEvent,
} from "react";
import type { TicketListFilter } from "@/server/events/organizer-ticketing";

type TicketEventOption = {
  id: string;
  title: string;
};

type TicketListQuery = {
  eventId: string;
  filter: TicketListFilter;
  search: string;
};

export function TicketFilterControls({
  eventId,
  events,
  filter,
  search,
}: TicketListQuery & { events: TicketEventOption[] }) {
  return (
    <TicketFilterControlsInner
      key={`${eventId}:${filter}`}
      eventId={eventId}
      events={events}
      filter={filter}
      search={search}
    />
  );
}

function TicketFilterControlsInner({
  eventId,
  events,
  filter,
  search,
}: TicketListQuery & { events: TicketEventOption[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  function updateQuery(next: Partial<TicketListQuery>) {
    const query = { eventId, filter, search, ...next };
    startTransition(() => {
      router.replace(buildTicketListHref(pathname, query), { scroll: false });
    });
  }

  return (
    <section
      aria-label="Filter attendees"
      aria-busy={isPending}
      className="ticket-filter-controls"
    >
      <label className="ticket-filter-field">
        <span>Event</span>
        <span className="ticket-filter-select-wrap">
          <select
            defaultValue={eventId}
            onChange={(change) => updateQuery({ eventId: change.currentTarget.value })}
          >
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.title}
              </option>
            ))}
          </select>
          <SelectChevron />
        </span>
      </label>
      <label className="ticket-filter-field">
        <span>Ticket status</span>
        <span className="ticket-filter-select-wrap">
          <select
            defaultValue={filter}
            onChange={(change) => {
              const nextFilter = parseTicketListFilter(
                change.currentTarget.value,
              );
              if (nextFilter) {
                updateQuery({ filter: nextFilter });
              }
            }}
          >
            <option value="all">All tickets</option>
            <option value="valid">Ready to check in</option>
            <option value="checked_in">Checked in</option>
            <option value="void">Voided</option>
          </select>
          <SelectChevron />
        </span>
      </label>
      <span aria-live="polite" className="visually-hidden">
        {isPending ? "Updating attendee list" : ""}
      </span>
    </section>
  );
}

export function TicketAttendeeSearch({
  eventId,
  filter,
  initialSearch,
}: Omit<TicketListQuery, "search"> & { initialSearch: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
      }
    },
    [],
  );

  function updateSearch(search: string) {
    router.replace(
      buildTicketListHref(pathname, { eventId, filter, search }),
      { scroll: false },
    );
  }

  function handleChange(value: string) {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = setTimeout(() => updateSearch(value), 300);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    const formData = new FormData(event.currentTarget);
    updateSearch(String(formData.get("q") ?? ""));
  }

  return (
    <form
      aria-label="Search attendees"
      className="ticket-attendee-search"
      onSubmit={handleSubmit}
      role="search"
    >
      <input
        autoComplete="off"
        defaultValue={initialSearch}
        maxLength={120}
        name="q"
        onChange={(change) => handleChange(change.currentTarget.value)}
        placeholder="Search attendees"
        type="search"
      />
      <button aria-label="Search attendees" type="submit">
        <SearchIcon />
      </button>
    </form>
  );
}

function buildTicketListHref(pathname: string, query: TicketListQuery) {
  const params = new URLSearchParams({ eventId: query.eventId });
  if (query.filter !== "all") {
    params.set("status", query.filter);
  }
  if (query.search.trim()) {
    params.set("q", query.search.trim().slice(0, 120));
  }
  return `${pathname}?${params.toString()}`;
}

function parseTicketListFilter(value: string): TicketListFilter | null {
  return value === "all" ||
    value === "valid" ||
    value === "checked_in" ||
    value === "void"
    ? value
    : null;
}

function SelectChevron() {
  return (
    <svg aria-hidden="true" className="ticket-select-chevron" viewBox="0 0 20 20">
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20">
      <circle cx="8.7" cy="8.7" r="5.6" />
      <path d="m13 13 4 4" />
    </svg>
  );
}
