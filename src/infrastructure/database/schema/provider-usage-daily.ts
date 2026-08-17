import { pgTable, uuid, text, integer, date, primaryKey } from 'drizzle-orm/pg-core';
import { merchants } from './merchants';

export const providerUsageDaily = pgTable(
  'provider_usage_daily',
  {
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id),
    provider: text('provider').notNull(),
    capability: text('capability').notNull(),
    day: date('day').notNull(),
    callCount: integer('call_count').notNull(),
    successCount: integer('success_count').notNull(),
    failCount: integer('fail_count').notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.merchantId, table.provider, table.capability, table.day] }),
  }),
);

export type ProviderUsageDaily = typeof providerUsageDaily.$inferSelect;
export type NewProviderUsageDaily = typeof providerUsageDaily.$inferInsert;