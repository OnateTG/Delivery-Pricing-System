import { pgTable, uuid, varchar, text, integer, timestamp, index } from 'drizzle-orm/pg-core';
import { customType } from 'drizzle-orm/pg-core/columns';
import { createId } from '@paralleldrive/cuid2';
import { merchants } from './merchants';
import { fulfillmentLocations } from './fulfillment-locations';

const geographyPolygon = customType({
  dataType: () => 'geography(Polygon,4326)',
  toDriver: (value: unknown) => value,
  fromDriver: (value: unknown) => value,
});

export const deliveryZones = pgTable(
  'delivery_zones',
  {
    id: uuid('id').primaryKey().$defaultFn(() => createId()),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id),
    name: varchar('name', { length: 255 }).notNull(),
    zoneType: text('zone_type', { enum: ['distance', 'polygon'] }).notNull(),
    status: text('status', { enum: ['active', 'inactive'] }).default('active').notNull(),
    priority: integer('priority').notNull(),
    area: geographyPolygon('area'),
    minDistanceMeters: integer('min_distance_meters'),
    maxDistanceMeters: integer('max_distance_meters'),
    fulfillmentLocationId: uuid('fulfillment_location_id').references(() => fulfillmentLocations.id),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    merchantPriorityIdx: index('delivery_zones_merchant_priority_idx').on(table.merchantId, table.priority),
    merchantFulfillmentIdx: index('delivery_zones_merchant_fulfillment_idx').on(
      table.merchantId,
      table.fulfillmentLocationId,
    ),
  }),
);

export type DeliveryZone = typeof deliveryZones.$inferSelect;
export type NewDeliveryZone = typeof deliveryZones.$inferInsert;