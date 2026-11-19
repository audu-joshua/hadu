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
  "paused",
  "cancelled",
  "completed",
]);
export const organizerStatusEnum = pgEnum("organizer_status", [
  "unverified",
  "pending_review",
  "changes_requested",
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
export const orderStatusEnum = pgEnum("order_status", [
  "pending",
  "paid",
  "failed",
  "expired",
  "refund_required",
]);
export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "successful",
  "failed",
]);
export const ticketStatusEnum = pgEnum("ticket_status", [
  "pending",
  "valid",
  "checked_in",
  "void",
]);
export const eventTeamRoleEnum = pgEnum("event_team_role", ["check_in"]);
export const eventTeamMemberStatusEnum = pgEnum("event_team_member_status", [
  "active",
  "disabled",
]);
export const eventTeamInvitationStatusEnum = pgEnum(
  "event_team_invitation_status",
  ["pending", "accepted", "revoked", "expired"],
);

export const organizers = pgTable(
  "organizers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 120 }).notNull(),
    displayName: varchar("display_name", { length: 160 }).notNull(),
    contactPhone: varchar("contact_phone", { length: 30 }),
    payoutBankName: varchar("payout_bank_name", { length: 120 }),
    payoutBankCode: varchar("payout_bank_code", { length: 32 }),
    payoutAccountName: varchar("payout_account_name", { length: 160 }),
    payoutAccountNumber: varchar("payout_account_number", { length: 32 }),
    paystackSubaccountCode: varchar("paystack_subaccount_code", { length: 80 }),
    paystackSubaccountMode: varchar("paystack_subaccount_mode", { length: 4 })
      .notNull()
      .default("test"),
    status: organizerStatusEnum("status").notNull().default("unverified"),
    reviewNote: text("review_note"),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("organizers_slug_idx").on(table.slug),
    uniqueIndex("organizers_paystack_subaccount_code_idx").on(
      table.paystackSubaccountCode,
    ),
  ],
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
    reviewNote: text("review_note"),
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

export const platformAdmins = pgTable(
  "platform_admins",
  {
    userId: text("user_id").primaryKey(),
    role: varchar("role", { length: 32 }).notNull().default("super_admin"),
    isBootstrap: boolean("is_bootstrap").notNull().default(false),
    grantedBy: text("granted_by"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("platform_admins_bootstrap_idx")
      .on(table.isBootstrap)
      .where(sql`${table.isBootstrap}`),
  ],
);

export const adminAuditLogs = pgTable(
  "admin_audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    adminUserId: text("admin_user_id").notNull(),
    action: varchar("action", { length: 64 }).notNull(),
    targetType: varchar("target_type", { length: 32 }).notNull(),
    targetId: text("target_id").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("admin_audit_logs_target_idx").on(
      table.targetType,
      table.targetId,
      table.createdAt,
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
    soldQuantity: integer("sold_quantity").notNull().default(0),
    reservedQuantity: integer("reserved_quantity").notNull().default(0),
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
      "ticket_types_inventory_check",
      sql`${table.soldQuantity} >= 0 AND ${table.reservedQuantity} >= 0 AND ${table.soldQuantity} + ${table.reservedQuantity} <= ${table.quantity}`,
    ),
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

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reference: varchar("reference", { length: 80 }).notNull(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "restrict" }),
    buyerName: varchar("buyer_name", { length: 160 }).notNull(),
    buyerEmail: varchar("buyer_email", { length: 254 }).notNull(),
    buyerPhone: varchar("buyer_phone", { length: 30 }),
    status: orderStatusEnum("status").notNull().default("pending"),
    subtotalKobo: integer("subtotal_kobo").notNull(),
    haduFeeKobo: integer("hadu_fee_kobo").notNull(),
    totalKobo: integer("total_kobo").notNull(),
    providerFeeKobo: integer("provider_fee_kobo"),
    accessTokenHash: text("access_token_hash").notNull(),
    holdExpiresAt: timestamp("hold_expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("orders_reference_idx").on(table.reference),
    index("orders_event_created_idx").on(table.eventId, table.createdAt),
    index("orders_expiry_idx").on(table.status, table.holdExpiresAt),
    check("orders_amounts_nonnegative_check", sql`
      ${table.subtotalKobo} >= 0
      AND ${table.haduFeeKobo} >= 0
      AND (
        ${table.totalKobo} = ${table.subtotalKobo}
        OR ${table.totalKobo} = ${table.subtotalKobo} + ${table.haduFeeKobo}
      )
      AND (${table.providerFeeKobo} IS NULL OR ${table.providerFeeKobo} >= 0)
    `),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    ticketTypeId: uuid("ticket_type_id")
      .notNull()
      .references(() => ticketTypes.id, { onDelete: "restrict" }),
    ticketName: varchar("ticket_name", { length: 120 }).notNull(),
    unitPriceNgn: integer("unit_price_ngn").notNull(),
    quantity: integer("quantity").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("order_items_order_idx").on(table.orderId),
    index("order_items_ticket_type_idx").on(table.ticketTypeId),
    check("order_items_quantity_positive_check", sql`${table.quantity} >= 1`),
    check("order_items_price_nonnegative_check", sql`${table.unitPriceNgn} >= 0`),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    provider: varchar("provider", { length: 32 }).notNull().default("paystack"),
    reference: varchar("reference", { length: 80 }).notNull(),
    providerTransactionId: text("provider_transaction_id"),
    status: paymentStatusEnum("status").notNull().default("pending"),
    amountKobo: integer("amount_kobo").notNull(),
    feesKobo: integer("fees_kobo"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("payments_reference_idx").on(table.reference),
    index("payments_order_idx").on(table.orderId),
    check("payments_amount_positive_check", sql`${table.amountKobo} >= 0`),
    check(
      "payments_fees_nonnegative_check",
      sql`${table.feesKobo} IS NULL OR ${table.feesKobo} >= 0`,
    ),
  ],
);

export const tickets = pgTable(
  "tickets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    orderItemId: uuid("order_item_id")
      .notNull()
      .references(() => orderItems.id, { onDelete: "restrict" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "restrict" }),
    ticketTypeId: uuid("ticket_type_id")
      .notNull()
      .references(() => ticketTypes.id, { onDelete: "restrict" }),
    tokenHash: text("token_hash").notNull(),
    status: ticketStatusEnum("status").notNull().default("pending"),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
    checkedInByUserId: text("checked_in_by_user_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("tickets_token_hash_idx").on(table.tokenHash),
    index("tickets_event_status_idx").on(table.eventId, table.status),
    index("tickets_order_idx").on(table.orderId),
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

export const eventTeamMembers = pgTable(
  "event_team_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    email: varchar("email", { length: 254 }).notNull(),
    role: eventTeamRoleEnum("role").notNull().default("check_in"),
    status: eventTeamMemberStatusEnum("status").notNull().default("active"),
    invitedByUserId: text("invited_by_user_id").notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull(),
    disabledAt: timestamp("disabled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("event_team_members_event_user_idx").on(table.eventId, table.userId),
    index("event_team_members_event_status_idx").on(table.eventId, table.status),
  ],
);

export const eventTeamInvitations = pgTable(
  "event_team_invitations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 254 }).notNull(),
    tokenHash: text("token_hash").notNull(),
    role: eventTeamRoleEnum("role").notNull().default("check_in"),
    status: eventTeamInvitationStatusEnum("status").notNull().default("pending"),
    invitedByUserId: text("invited_by_user_id").notNull(),
    acceptedUserId: text("accepted_user_id"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("event_team_invitations_token_hash_idx").on(table.tokenHash),
    index("event_team_invitations_event_status_idx").on(table.eventId, table.status),
  ],
);

export const organizerPayoutOtpChallenges = pgTable(
  "organizer_payout_otp_challenges",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizers.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    codeHash: text("code_hash").notNull(),
    payoutTargetHash: text("payout_target_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("organizer_payout_otp_challenges_owner_idx").on(
      table.organizerId,
      table.userId,
      table.createdAt,
    ),
  ],
);

export const organizerAuditLogs = pgTable(
  "organizer_audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizers.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    action: varchar("action", { length: 64 }).notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("organizer_audit_logs_owner_idx").on(
      table.organizerId,
      table.createdAt,
    ),
  ],
);

export const organizersRelations = relations(organizers, ({ many }) => ({
  events: many(events),
  members: many(organizerMembers),
  payoutOtpChallenges: many(organizerPayoutOtpChallenges),
  auditLogs: many(organizerAuditLogs),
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

export const organizerPayoutOtpChallengesRelations = relations(
  organizerPayoutOtpChallenges,
  ({ one }) => ({
    organizer: one(organizers, {
      fields: [organizerPayoutOtpChallenges.organizerId],
      references: [organizers.id],
    }),
  }),
);

export const organizerAuditLogsRelations = relations(
  organizerAuditLogs,
  ({ one }) => ({
    organizer: one(organizers, {
      fields: [organizerAuditLogs.organizerId],
      references: [organizers.id],
    }),
  }),
);
