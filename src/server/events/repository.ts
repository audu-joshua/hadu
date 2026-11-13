import type { EventRecord } from "@/features/events/types";
import { createDemoEvents } from "./demo-events";

export type EventRepository = {
  findPublishedEvents(): Promise<EventRecord[]>;
  findPublishedEventBySlug(slug: string): Promise<EventRecord | null>;
};

export const demoEventRepository: EventRepository = {
  async findPublishedEvents() {
    const now = Date.now();
    return createDemoEvents().filter(
      (event) => event.status === "published" && Date.parse(event.startsAt) >= now,
    );
  },

  async findPublishedEventBySlug(slug) {
    const event = createDemoEvents().find(
      (item) => item.slug === slug && item.status === "published",
    );

    if (!event || Date.parse(event.startsAt) < Date.now()) {
      return null;
    }

    return event;
  },
};
