import { pgTable, uuid, integer, primaryKey } from 'drizzle-orm/pg-core';
import { merchants } from './merchants';

export const merchantPricingCurrent = pgTable(
  'merchant_pricing_current',
  {
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id),
    pricingVersion: integer('pricing_version').notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.merchantId] }),
  }),
);

export type MerchantPricingCurrent = typeof merchantPricingCurrent.$inferSelect;
export type NewMerchantPricingCurrent = typeof merchantPricingCurrent.$inferInsert;