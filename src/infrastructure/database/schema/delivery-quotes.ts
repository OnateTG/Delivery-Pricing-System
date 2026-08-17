import { pgTable, uuid, integer, bigint, varchar, text, boolean, timestamp, index } from 'drizzle-orm/pg-core';
import { customType } from 'drizzle-orm/pg-core/columns';
import { createId } from '@paralleldrive/cuid2';
import { merchants } from './merchants';
import { fulfillmentLocations } from './fulfillment-locations';
import { deliveryZones } from './delivery-zones';

const geographyPoint = customType({
  dataType: () => 'geography(Point,4326)',
  toDriver: (value: unknown) => value,
  fromDriver: (value: unknown) => value,
});

export const deliveryQuotes = pgTable(
  'delivery_quotes',
  {
    id: uuid('id').primaryKey().$defaultFn(() => createId()),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id),
    fulfillmentLocationId: uuid('fulfillment_location_id')
      .notNull()
      .references(() => fulfillmentLocations.id),
    destinationPoint: geographyPoint('destination_point').notNull(),
    destinationFormattedAddress: text('destination_formatted_address').notNull(),
    straightLineDistanceMeters: integer('straight_line_distance_meters').notNull(),
    roadDistanceMeters: integer('road_distance_meters').notNull(),
    durationSeconds: integer('duration_seconds'),
    zoneId: uuid('zone_id').references(() => deliveryZones.id),
    pricingVersion: integer('pricing_version').notNull(),
    feeMinor: bigint('fee_minor', { mode: 'number' }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull(),
    locationProvider: text('location_provider').notNull(),
    locationProviderReference: text('location_provider_reference').notNull(),
    routingProvider: text('routing_provider').notNull(),
    routingProviderReference: text('routing_provider_reference').notNull(),
    fallbackUsed: boolean('fallback_used').default(false).notNull(),
    fallbackReason: text('fallback_reason'),
    signature: text('signature').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    status: text('status', { enum: ['active', 'redeemed', 'expired', 'cancelled'] }).default('active').notNull(),
    redeemedAt: timestamp('redeemed_at', { withTimezone: true }),
    redeemedBy: text('redeemed_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    merchantStatusExpiresAtIdx: index('delivery_quotes_merchant_status_expires_at_idx').on(
      table.merchantId,
      table.status,
      table.expiresAt,
    ),
  }),
);

export type DeliveryQuote = typeof deliveryQuotes.$inferSelect;
export type NewDeliveryQuote = typeof deliveryQuotes.$inferInsert;