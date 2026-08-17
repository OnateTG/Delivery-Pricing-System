import { pgTable, uuid, integer, text, timestamp, index } from 'drizzle-orm/pg-core';
import { customType } from 'drizzle-orm/pg-core/columns';
import { createId } from '@paralleldrive/cuid2';
import { merchants } from './merchants';
import { fulfillmentLocations } from './fulfillment-locations';

const geographyPoint = customType({
  dataType: () => 'geography(Point,4326)',
  toDriver: (value: unknown) => value,
  fromDriver: (value: unknown) => value,
});

export const routeCalculations = pgTable(
  'route_calculations',
  {
    id: uuid('id').primaryKey().$defaultFn(() => createId()),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id),
    originId: uuid('origin_id')
      .notNull()
      .references(() => fulfillmentLocations.id),
    originPoint: geographyPoint('origin_point').notNull(),
    destinationPoint: geographyPoint('destination_point').notNull(),
    distanceMeters: integer('distance_meters').notNull(),
    straightLineDistanceMeters: integer('straight_line_distance_meters').notNull(),
    durationSeconds: integer('duration_seconds'),
    routingProvider: text('routing_provider').notNull(),
    providerReference: text('provider_reference').notNull(),
    routingProfile: text('routing_profile', { enum: ['pricing', 'eta'] }).notNull(),
    trafficModel: text('traffic_model'),
    status: text('status', { enum: ['ok', 'failed'] }).notNull(),
    failureReason: text('failure_reason'),
    calculatedAt: timestamp('calculated_at', { withTimezone: true }).notNull(),
  },
  (table) => ({
    originCalculatedAtIdx: index('route_calculations_origin_calculated_at_idx').on(
      table.originId,
      table.calculatedAt,
    ),
    merchantProfileCalculatedAtIdx: index('route_calculations_merchant_profile_calculated_at_idx').on(
      table.merchantId,
      table.routingProfile,
      table.calculatedAt,
    ),
  }),
);

export type RouteCalculation = typeof routeCalculations.$inferSelect;
export type NewRouteCalculation = typeof routeCalculations.$inferInsert;