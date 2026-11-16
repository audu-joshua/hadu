export const EVENT_CATEGORIES = [
  "Music & live",
  "Nightlife",
  "Arts & culture",
  "Community",
  "Workshops",
  "Professional & Leadership",
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export type EventTicketType = {
  id?: string;
  name: string;
  price: number;
  quantity: number;
  availableQuantity?: number;
  salesStartAt: string | null;
  salesEndAt: string | null;
  minPerOrder: number;
  maxPerOrder: number;
};

export type EventRecord = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  category: EventCategory;
  startsAt: string;
  endsAt: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  venue: {
    name: string;
    area: string;
  };
  organizerName: string;
  ticketTypes: EventTicketType[];
  posterTheme: "sunset" | "garden" | "sky" | "night";
  posterEyebrow: string;
  posterTitle: string[];
  posterImageUrl?: string | null;
  payoutReady: boolean;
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
