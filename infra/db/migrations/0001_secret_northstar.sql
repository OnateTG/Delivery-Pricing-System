CREATE TABLE IF NOT EXISTS "merchant_pricing_current" (
	"merchant_id" uuid NOT NULL,
	"pricing_version" integer NOT NULL,
	CONSTRAINT "merchant_pricing_current_merchant_id_pk" PRIMARY KEY("merchant_id")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "merchant_pricing_current" ADD CONSTRAINT "merchant_pricing_current_merchant_id_merchants_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
