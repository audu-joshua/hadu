CREATE TABLE "organizer_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"action" varchar(64) NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organizer_payout_otp_challenges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"code_hash" text NOT NULL,
	"payout_target_hash" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "organizers" ADD COLUMN "payout_bank_name" varchar(120);--> statement-breakpoint
ALTER TABLE "organizers" ADD COLUMN "payout_bank_code" varchar(32);--> statement-breakpoint
ALTER TABLE "organizers" ADD COLUMN "payout_account_name" varchar(160);--> statement-breakpoint
ALTER TABLE "organizers" ADD COLUMN "payout_account_number" varchar(32);--> statement-breakpoint
ALTER TABLE "organizer_audit_logs" ADD CONSTRAINT "organizer_audit_logs_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizer_payout_otp_challenges" ADD CONSTRAINT "organizer_payout_otp_challenges_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "organizer_audit_logs_owner_idx" ON "organizer_audit_logs" USING btree ("organizer_id","created_at");--> statement-breakpoint
CREATE INDEX "organizer_payout_otp_challenges_owner_idx" ON "organizer_payout_otp_challenges" USING btree ("organizer_id","user_id","created_at");