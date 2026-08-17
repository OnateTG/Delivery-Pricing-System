CREATE TABLE IF NOT EXISTS "delivery_pricing_rules" (
	"id" uuid PRIMARY KEY NOT NULL,
	"merchant_id" uuid NOT NULL,
	"zone_id" uuid,
	"pricing_version" integer NOT NULL,
	"min_distance_meters" integer NOT NULL,
	"max_distance_meters" integer NOT NULL,
	"fee_minor" bigint NOT NULL,
	"currency" varchar(3) NOT NULL,
	"effective_from" timestamp with time zone NOT NULL,
	"effective_to" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "delivery_pricing_rules_merchant_zone_version_distance_unique" UNIQUE("merchant_id","pricing_version","min_distance_meters","zone_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "delivery_quotes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"merchant_id" uuid NOT NULL,
	"fulfillment_location_id" uuid NOT NULL,
	"destination_point" geography(Point,4326) NOT NULL,
	"destination_formatted_address" text NOT NULL,
	"straight_line_distance_meters" integer NOT NULL,
	"road_distance_meters" integer NOT NULL,
	"duration_seconds" integer,
	"zone_id" uuid,
	"pricing_version" integer NOT NULL,
	"fee_minor" bigint NOT NULL,
	"currency" varchar(3) NOT NULL,
	"location_provider" text NOT NULL,
	"location_provider_reference" text NOT NULL,
	"routing_provider" text NOT NULL,
	"routing_provider_reference" text NOT NULL,
	"fallback_used" boolean DEFAULT false NOT NULL,
	"fallback_reason" text,
	"signature" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"redeemed_at" timestamp with time zone,
	"redeemed_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "delivery_zones" (
	"id" uuid PRIMARY KEY NOT NULL,
	"merchant_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"zone_type" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"priority" integer NOT NULL,
	"area" geography(Polygon,4326),
	"min_distance_meters" integer,
	"max_distance_meters" integer,
	"fulfillment_location_id" uuid,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "fulfillment_locations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"merchant_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"formatted_address" text NOT NULL,
	"location" geography(Point,4326) NOT NULL,
	"provider" text,
	"provider_reference" text,
	"is_default" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "location_resolutions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"merchant_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"provider_reference" text,
	"raw_query" text,
	"formatted_address" text NOT NULL,
	"location" geography(Point,4326) NOT NULL,
	"country" text,
	"state" text,
	"city" text,
	"locality" text,
	"district" text,
	"postal_code" text,
	"place_type" text,
	"confidence" text NOT NULL,
	"confidence_evidence" jsonb,
	"provenance" text NOT NULL,
	"confirmed" boolean DEFAULT false NOT NULL,
	"raw_provider_payload" jsonb,
	"resolved_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "merchants" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"default_country_code" varchar(2) NOT NULL,
	"default_currency" varchar(3) NOT NULL,
	"distance_unit" text DEFAULT 'meters' NOT NULL,
	"geographic_bias" varchar(1024) DEFAULT '{}',
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "provider_call_audit" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"capability" text NOT NULL,
	"merchant_id" uuid,
	"success" boolean NOT NULL,
	"latency_ms" integer,
	"error_code" text,
	"fallback_triggered" boolean DEFAULT false NOT NULL,
	"request_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "provider_usage_daily" (
	"merchant_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"capability" text NOT NULL,
	"day" date NOT NULL,
	"call_count" integer NOT NULL,
	"success_count" integer NOT NULL,
	"fail_count" integer NOT NULL,
	CONSTRAINT "provider_usage_daily_merchant_id_provider_capability_day_pk" PRIMARY KEY("merchant_id","provider","capability","day")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "route_calculations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"merchant_id" uuid NOT NULL,
	"origin_id" uuid NOT NULL,
	"origin_point" geography(Point,4326) NOT NULL,
	"destination_point" geography(Point,4326) NOT NULL,
	"distance_meters" integer NOT NULL,
	"straight_line_distance_meters" integer NOT NULL,
	"duration_seconds" integer,
	"routing_provider" text NOT NULL,
	"provider_reference" text NOT NULL,
	"routing_profile" text NOT NULL,
	"traffic_model" text,
	"status" text NOT NULL,
	"failure_reason" text,
	"calculated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "delivery_pricing_rules" ADD CONSTRAINT "delivery_pricing_rules_merchant_id_merchants_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "delivery_pricing_rules" ADD CONSTRAINT "delivery_pricing_rules_zone_id_delivery_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "public"."delivery_zones"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "delivery_quotes" ADD CONSTRAINT "delivery_quotes_merchant_id_merchants_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "delivery_quotes" ADD CONSTRAINT "delivery_quotes_fulfillment_location_id_fulfillment_locations_id_fk" FOREIGN KEY ("fulfillment_location_id") REFERENCES "public"."fulfillment_locations"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "delivery_quotes" ADD CONSTRAINT "delivery_quotes_zone_id_delivery_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "public"."delivery_zones"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "delivery_zones" ADD CONSTRAINT "delivery_zones_merchant_id_merchants_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "delivery_zones" ADD CONSTRAINT "delivery_zones_fulfillment_location_id_fulfillment_locations_id_fk" FOREIGN KEY ("fulfillment_location_id") REFERENCES "public"."fulfillment_locations"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "location_resolutions" ADD CONSTRAINT "location_resolutions_merchant_id_merchants_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "provider_call_audit" ADD CONSTRAINT "provider_call_audit_merchant_id_merchants_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "provider_usage_daily" ADD CONSTRAINT "provider_usage_daily_merchant_id_merchants_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "route_calculations" ADD CONSTRAINT "route_calculations_merchant_id_merchants_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "route_calculations" ADD CONSTRAINT "route_calculations_origin_id_fulfillment_locations_id_fk" FOREIGN KEY ("origin_id") REFERENCES "public"."fulfillment_locations"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "delivery_quotes_merchant_status_expires_at_idx" ON "delivery_quotes" USING btree ("merchant_id","status","expires_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "delivery_zones_merchant_priority_idx" ON "delivery_zones" USING btree ("merchant_id","priority");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "delivery_zones_merchant_fulfillment_idx" ON "delivery_zones" USING btree ("merchant_id","fulfillment_location_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "location_resolutions_provider_reference_idx" ON "location_resolutions" USING btree ("provider","provider_reference");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "location_resolutions_merchant_resolved_at_idx" ON "location_resolutions" USING btree ("merchant_id","resolved_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "provider_call_audit_provider_capability_created_at_idx" ON "provider_call_audit" USING btree ("provider","capability","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "route_calculations_origin_calculated_at_idx" ON "route_calculations" USING btree ("origin_id","calculated_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "route_calculations_merchant_profile_calculated_at_idx" ON "route_calculations" USING btree ("merchant_id","routing_profile","calculated_at");