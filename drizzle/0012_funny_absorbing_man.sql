CREATE TYPE "public"."event_team_invitation_status" AS ENUM('pending', 'accepted', 'revoked', 'expired');--> statement-breakpoint
CREATE TYPE "public"."event_team_member_status" AS ENUM('active', 'disabled');--> statement-breakpoint
CREATE TYPE "public"."event_team_role" AS ENUM('check_in');--> statement-breakpoint
CREATE TABLE "event_team_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"email" varchar(254) NOT NULL,
	"token_hash" text NOT NULL,
	"role" "event_team_role" DEFAULT 'check_in' NOT NULL,
	"status" "event_team_invitation_status" DEFAULT 'pending' NOT NULL,
	"invited_by_user_id" text NOT NULL,
	"accepted_user_id" text,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_team_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"email" varchar(254) NOT NULL,
	"role" "event_team_role" DEFAULT 'check_in' NOT NULL,
	"status" "event_team_member_status" DEFAULT 'active' NOT NULL,
	"invited_by_user_id" text NOT NULL,
	"accepted_at" timestamp with time zone NOT NULL,
	"disabled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "checked_in_by_user_id" text;--> statement-breakpoint
ALTER TABLE "event_team_invitations" ADD CONSTRAINT "event_team_invitations_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_team_members" ADD CONSTRAINT "event_team_members_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "event_team_invitations_token_hash_idx" ON "event_team_invitations" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "event_team_invitations_event_status_idx" ON "event_team_invitations" USING btree ("event_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "event_team_members_event_user_idx" ON "event_team_members" USING btree ("event_id","user_id");--> statement-breakpoint
CREATE INDEX "event_team_members_event_status_idx" ON "event_team_members" USING btree ("event_id","status");