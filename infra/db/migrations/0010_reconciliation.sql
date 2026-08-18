CREATE SCHEMA IF NOT EXISTS drizzle;
CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (
    id SERIAL PRIMARY KEY,
    "hash" text NOT NULL,
    "created_at" bigint
);

CREATE TABLE IF NOT EXISTS "organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" varchar(255) NOT NULL,
	"description" text,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "delivery_pricing_rules" ADD COLUMN IF NOT EXISTS "priority" integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE "merchants" ADD COLUMN IF NOT EXISTS "organization_id" uuid;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "merchants" ADD CONSTRAINT "merchants_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "merchant_credentials" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"merchant_id" uuid NOT NULL REFERENCES "public"."merchants"("id") ON DELETE CASCADE,
	"key_hash" text NOT NULL,
	"key_prefix" varchar(8) NOT NULL,
	"role" text DEFAULT 'consumer' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"revoked_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_used_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "idempotency_keys" (
	"key" varchar(255) PRIMARY KEY NOT NULL,
	"tenant_id" varchar(255) NOT NULL,
	"response_hash" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL
);
--> statement-breakpoint
ALTER TABLE "merchant_credentials" ADD COLUMN IF NOT EXISTS "role" text NOT NULL DEFAULT 'consumer';
ALTER TABLE "merchant_credentials" ADD COLUMN IF NOT EXISTS "version" integer NOT NULL DEFAULT 1;
ALTER TABLE "merchant_credentials" ADD COLUMN IF NOT EXISTS "last_used_at" timestamp;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "merchant_credentials_key_hash_idx" ON "merchant_credentials" USING btree ("key_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "merchant_credentials_merchant_id_idx" ON "merchant_credentials" USING btree ("merchant_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "merchant_credentials_merchant_id_status_idx" ON "merchant_credentials" USING btree ("merchant_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idempotency_keys_expires_at_idx" ON "idempotency_keys" USING btree ("expires_at");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "fulfillment_locations" ADD CONSTRAINT "fulfillment_locations_merchant_id_merchants_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "delivery_pricing_rules" ADD CONSTRAINT "fee_minor_positive" CHECK (fee_minor >= 0);
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "delivery_pricing_rules" ADD CONSTRAINT "effective_dates_valid" CHECK (effective_to IS NULL OR effective_to > effective_from);
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "delivery_zones" ADD CONSTRAINT "distance_range_valid" CHECK (max_distance_meters > min_distance_meters);
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "delivery_zones_area_idx" ON "delivery_zones" USING gist ("area");
