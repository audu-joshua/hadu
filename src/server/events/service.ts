import type {
  EventFilters,
  EventRecord,
  PaginatedEvents,
} from "@/features/events/types";
import { getYolaDateKey } from "@/features/events/date-utils";
import { demoEventRepository } from "./repository";

export async function getPublishedEvents(
  filters: EventFilters,
): Promise<PaginatedEvents> {
  const events = await demoEventRepository.findPublishedEvents();
  const normalizedSearch = filters.search?.toLocaleLowerCase("en-NG") ?? "";
  const matchingEvents = events
    .filter((event) => {
      const matchesCategory =
        !filters.category || event.category === filters.category;
      const matchesDate =
        !filters.date || getYolaDateKey(event.startsAt) === filters.date;
      const searchableText = [
        event.title,
        event.summary,
        event.category,
        event.venue.name,
        event.venue.area,
      ]
        .join(" ")
        .toLocaleLowerCase("en-NG");

      return (
        matchesCategory &&
        matchesDate &&
        (!normalizedSearch || searchableText.includes(normalizedSearch))
      );
    })
    .sort((left, right) => left.startsAt.localeCompare(right.startsAt));

  const start = (filters.page - 1) * filters.pageSize;
  const pageCount = Math.ceil(matchingEvents.length / filters.pageSize);

  return {
    data: matchingEvents.slice(start, start + filters.pageSize),
    pagination: {
      page: filters.page,
      pageSize: filters.pageSize,
      total: matchingEvents.length,
      pages: pageCount,
    },
  };
}

export async function getPublishedEventBySlug(
  slug: string,
): Promise<EventRecord | null> {
  return demoEventRepository.findPublishedEventBySlug(slug);
}
