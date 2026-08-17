import { pgTable, uuid, varchar, text, boolean, timestamp } from 'drizzle-orm/pg-core';
import { customType } from 'drizzle-orm/pg-core/columns';
import { createId } from '@paralleldrive/cuid2';
import { merchants } from './merchants';

const geographyPoint = customType({
  dataType: () => 'geography(Point,4326)',
  toDriver: (value: unknown) => value,
  fromDriver: (value: unknown) => value,
});

export const fulfillmentLocations = pgTable('fulfillment_locations', {
  id: uuid('id').primaryKey().$defaultFn(() => createId()),
  merchantId: uuid('merchant_id').notNull().references(() => merchants.id),
  name: varchar('name', { length: 255 }).notNull(),
  formattedAddress: text('formatted_address').notNull(),
  location: geographyPoint('location').notNull(),
  provider: text('provider'),
  providerReference: text('provider_reference'),
  isDefault: boolean('is_default').default(false).notNull(),
  status: text('status', { enum: ['active', 'inactive'] }).default('active').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type FulfillmentLocation = typeof fulfillmentLocations.$inferSelect;
export type NewFulfillmentLocation = typeof fulfillmentLocations.$inferInsert;