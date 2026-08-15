import { pgTable, uuid, varchar, char, enum, timestamp } from 'drizzle-orm/pg-core';
import { createId } from '@paralleldrive/cuid2';

export const merchants = pgTable('merchants', {
  id: uuid('id').primaryKey().$defaultFn(() => createId()),
  name: varchar('name', { length: 255 }).notNull(),
  defaultCountryCode: char('default_country_code', { length: 2 }).notNull(),
  defaultCurrency: char('default_currency', { length: 3 }).notNull(),
  distanceUnit: enum('distance_unit', ['meters', 'kilometers']).default('meters').notNull(),
  geographicBias: varchar('geographic_bias', { length: 1024 }).default('{}'),
  status: enum('status', ['active', 'suspended']).default('active').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type Merchant = typeof merchants.$inferSelect;
export type NewMerchant = typeof merchants.$inferInsert;