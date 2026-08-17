import { pgTable, uuid, varchar, text, timestamp } from 'drizzle-orm/pg-core';
import { createId } from '@paralleldrive/cuid2';

export const merchants = pgTable('merchants', {
  id: uuid('id').primaryKey().$defaultFn(() => createId()),
  name: varchar('name', { length: 255 }).notNull(),
  defaultCountryCode: varchar('default_country_code', { length: 2 }).notNull(),
  defaultCurrency: varchar('default_currency', { length: 3 }).notNull(),
  distanceUnit: text('distance_unit', { enum: ['meters', 'kilometers'] }).default('meters').notNull(),
  geographicBias: varchar('geographic_bias', { length: 1024 }).default('{}'),
  status: text('status', { enum: ['active', 'suspended'] }).default('active').notNull(),
  organizationId: uuid('organization_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type Merchant = typeof merchants.$inferSelect;
export type NewMerchant = typeof merchants.$inferInsert;