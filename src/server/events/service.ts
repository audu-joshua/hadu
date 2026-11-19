import type {
  EventFilters,
  EventRecord,
  PaginatedEvents,
} from "@/features/events/types";
import { databaseEventRepository } from "./repository";

export async function getPublishedEvents(
  filters: EventFilters,
): Promise<PaginatedEvents> {
  return databaseEventRepository.findPublishedEvents(filters);
}

export async function getRecentlyPublishedEvents(
  limit: number,
): Promise<EventRecord[]> {
  return databaseEventRepository.findRecentlyPublishedEvents(limit);
}

export async function getPublishedEventBySlug(
  slug: string,
): Promise<EventRecord | null> {
  return databaseEventRepository.findPublishedEventBySlug(slug);
}

export async function getPublishedEventSitemapEntries() {
  return databaseEventRepository.findPublishedEventSitemapEntries();
}
