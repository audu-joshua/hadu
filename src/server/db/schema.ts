import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { EVENT_CATEGORIES } from "@/features/events/types";

export const eventCategoryEnum = pgEnum("event_category", EVENT_CATEGORIES);
export const eventStatusEnum = pgEnum("event_status", [
  "draft",
  "pending_review",
  "changes_requested",
  "rejected",
  "published",
  "cancelled",
  "completed",
]);
export const organizerStatusEnum = pgEnum("organizer_status", [
  "unverified",
  "pending_review",
  "verified",
  "rejected",
]);
export const organizerMemberRoleEnum = pgEnum("organizer_member_role", [
  "owner",
  "admin",
  "staff",
]);
export const posterThemeEnum = pgEnum("poster_theme", [
  "sunset",
  "garden",
  "sky",
  "night",
]);

export const organizers = pgTable(
  "organizers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 120 }).notNull(),
    displayName: varchar("display_name", { length: 160 }).notNull(),
    status: organizerStatusEnum("status").notNull().default("unverified"),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("organizers_slug_idx").on(table.slug)],
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizers.id, { onDelete: "restrict" }),
    slug: varchar("slug", { length: 160 }).notNull(),
    title: varchar("title", { length: 180 }).notNull(),
    summary: varchar("summary", { length: 280 }).notNull(),
    description: text("description").notNull(),
    category: eventCategoryEnum("category").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    contactEmail: varchar("contact_email", { length: 254 }),
    contactPhone: varchar("contact_phone", { length: 30 }),
    venueName: varchar("venue_name", { length: 180 }).notNull(),
    venueArea: varchar("venue_area", { length: 120 }).notNull(),
    posterImageKey: text("poster_image_key"),
    posterTheme: posterThemeEnum("poster_theme").notNull(),
    posterEyebrow: varchar("poster_eyebrow", { length: 120 }).notNull(),
    posterTitle: text("poster_title").array().notNull(),
    status: eventStatusEnum("status").notNull().default("draft"),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("events_slug_idx").on(table.slug),
    index("events_public_discovery_idx").on(table.status, table.startsAt),
    index("events_organizer_idx").on(table.organizerId),
    check(
      "events_end_after_start_check",
      sql`${table.endsAt} IS NULL OR ${table.endsAt} > ${table.startsAt}`,
    ),
  ],
);

export const ticketTypes = pgTable(
  "ticket_types",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    priceNgn: integer("price_ngn").notNull().default(0),
    quantity: integer("quantity").notNull().default(0),
    salesStartAt: timestamp("sales_start_at", { withTimezone: true }),
    salesEndAt: timestamp("sales_end_at", { withTimezone: true }),
    minPerOrder: integer("min_per_order").notNull().default(1),
    maxPerOrder: integer("max_per_order").notNull().default(10),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("ticket_types_event_name_idx").on(table.eventId, table.name),
    index("ticket_types_event_idx").on(table.eventId),
    check("ticket_types_price_nonnegative_check", sql`${table.priceNgn} >= 0`),
    check("ticket_types_quantity_nonnegative_check", sql`${table.quantity} >= 0`),
    check(
      "ticket_types_order_limits_check",
      sql`${table.minPerOrder} >= 1 AND ${table.maxPerOrder} >= ${table.minPerOrder}`,
    ),
    check(
      "ticket_types_sales_window_check",
      sql`${table.salesStartAt} IS NULL OR ${table.salesEndAt} IS NULL OR ${table.salesEndAt} > ${table.salesStartAt}`,
    ),
  ],
);

export const organizerMembers = pgTable(
  "organizer_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizers.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    role: organizerMemberRoleEnum("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("organizer_members_organizer_user_idx").on(
      table.organizerId,
      table.userId,
    ),
    index("organizer_members_user_idx").on(table.userId),
  ],
);

export const organizersRelations = relations(organizers, ({ many }) => ({
  events: many(events),
  members: many(organizerMembers),
}));

export const eventsRelations = relations(events, ({ one, many }) => ({
  organizer: one(organizers, {
    fields: [events.organizerId],
    references: [organizers.id],
  }),
  ticketTypes: many(ticketTypes),
}));

export const ticketTypesRelations = relations(ticketTypes, ({ one }) => ({
  event: one(events, {
    fields: [ticketTypes.eventId],
    references: [events.id],
  }),
}));

export const organizerMembersRelations = relations(
  organizerMembers,
  ({ one }) => ({
    organizer: one(organizers, {
      fields: [organizerMembers.organizerId],
      references: [organizers.id],
    }),
  }),
);
