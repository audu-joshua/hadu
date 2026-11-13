CREATE TYPE "public"."event_category" AS ENUM('Music & live', 'Nightlife', 'Arts & culture', 'Community', 'Workshops');--> statement-breakpoint
CREATE TYPE "public"."event_status" AS ENUM('draft', 'pending_review', 'changes_requested', 'rejected', 'published', 'cancelled', 'completed');--> statement-breakpoint
CREATE TYPE "public"."organizer_status" AS ENUM('unverified', 'pending_review', 'verified', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."poster_theme" AS ENUM('sunset', 'garden', 'sky', 'night');--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"slug" varchar(160) NOT NULL,
	"title" varchar(180) NOT NULL,
	"summary" varchar(280) NOT NULL,
	"description" text NOT NULL,
	"category" "event_category" NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"venue_name" varchar(180) NOT NULL,
	"venue_area" varchar(120) NOT NULL,
	"poster_theme" "poster_theme" NOT NULL,
	"poster_eyebrow" varchar(120) NOT NULL,
	"poster_title" text[] NOT NULL,
	"status" "event_status" DEFAULT 'draft' NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_end_after_start_check" CHECK ("events"."ends_at" > "events"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "organizers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(120) NOT NULL,
	"display_name" varchar(160) NOT NULL,
	"status" "organizer_status" DEFAULT 'unverified' NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ticket_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"price_ngn" integer DEFAULT 0 NOT NULL,
	"quantity" integer DEFAULT 0 NOT NULL,
	"sales_start_at" timestamp with time zone,
	"sales_end_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ticket_types_price_nonnegative_check" CHECK ("ticket_types"."price_ngn" >= 0),
	CONSTRAINT "ticket_types_quantity_nonnegative_check" CHECK ("ticket_types"."quantity" >= 0),
	CONSTRAINT "ticket_types_sales_window_check" CHECK ("ticket_types"."sales_start_at" IS NULL OR "ticket_types"."sales_end_at" IS NULL OR "ticket_types"."sales_end_at" > "ticket_types"."sales_start_at")
);
--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_types" ADD CONSTRAINT "ticket_types_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "events_slug_idx" ON "events" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "events_public_discovery_idx" ON "events" USING btree ("status","starts_at");--> statement-breakpoint
CREATE INDEX "events_organizer_idx" ON "events" USING btree ("organizer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "organizers_slug_idx" ON "organizers" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "ticket_types_event_name_idx" ON "ticket_types" USING btree ("event_id","name");--> statement-breakpoint
CREATE INDEX "ticket_types_event_idx" ON "ticket_types" USING btree ("event_id");