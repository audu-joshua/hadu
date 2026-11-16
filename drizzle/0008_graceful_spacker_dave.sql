ALTER TABLE "orders" DROP CONSTRAINT "orders_amounts_nonnegative_check";--> statement-breakpoint
ALTER TABLE "organizers" ADD COLUMN "contact_phone" varchar(30);--> statement-breakpoint
ALTER TABLE "organizers" ADD COLUMN "paystack_subaccount_code" varchar(80);--> statement-breakpoint
CREATE UNIQUE INDEX "organizers_paystack_subaccount_code_idx" ON "organizers" USING btree ("paystack_subaccount_code");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_amounts_nonnegative_check" CHECK (
      "orders"."subtotal_kobo" >= 0
      AND "orders"."hadu_fee_kobo" >= 0
      AND (
        "orders"."total_kobo" = "orders"."subtotal_kobo"
        OR "orders"."total_kobo" = "orders"."subtotal_kobo" + "orders"."hadu_fee_kobo"
      )
      AND ("orders"."provider_fee_kobo" IS NULL OR "orders"."provider_fee_kobo" >= 0)
    );