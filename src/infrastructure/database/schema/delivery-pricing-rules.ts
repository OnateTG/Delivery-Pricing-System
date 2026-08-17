import { pgTable, uuid, varchar, integer, bigint, timestamp, unique } from 'drizzle-orm/pg-core';
import { createId } from '@paralleldrive/cuid2';
import { merchants } from './merchants';
import { deliveryZones } from './delivery-zones';

export const deliveryPricingRules = pgTable(
  'delivery_pricing_rules',
  {
    id: uuid('id').primaryKey().$defaultFn(() => createId()),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id),
    zoneId: uuid('zone_id').references(() => deliveryZones.id),
    pricingVersion: integer('pricing_version').notNull(),
    priority: integer('priority').notNull().default(0),
    minDistanceMeters: integer('min_distance_meters').notNull(),
    maxDistanceMeters: integer('max_distance_meters').notNull(),
    feeMinor: bigint('fee_minor', { mode: 'number' }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull(),
    effectiveFrom: timestamp('effective_from', { withTimezone: true }).notNull(),
    effectiveTo: timestamp('effective_to', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    merchantPricingVersionMinDistanceZoneUnique: unique('delivery_pricing_rules_merchant_zone_version_distance_unique').on(
      table.merchantId,
      table.pricingVersion,
      table.minDistanceMeters,
      table.zoneId,
    ),
  }),
);

export type DeliveryPricingRule = typeof deliveryPricingRules.$inferSelect;
export type NewDeliveryPricingRule = typeof deliveryPricingRules.$inferInsert;