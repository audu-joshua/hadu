export const EVENT_CATEGORIES = [
  "Music & live",
  "Nightlife",
  "Arts & culture",
  "Community",
  "Workshops",
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export type EventTicketType = {
  name: string;
  price: number;
};

export type EventRecord = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  category: EventCategory;
  startsAt: string;
  endsAt: string;
  venue: {
    name: string;
    area: string;
  };
  organizerName: string;
  ticketTypes: EventTicketType[];
  posterTheme: "sunset" | "garden" | "sky" | "night";
  posterEyebrow: string;
  posterTitle: string[];
  status: "published";
  isDemo: boolean;
};

export type EventFilters = {
  search?: string;
  category?: EventCategory;
  date?: string;
  page: number;
  pageSize: number;
};

export type PaginatedEvents = {
  data: EventRecord[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    pages: number;
  };
};
