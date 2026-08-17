import { pgTable, uuid, varchar, text, integer, timestamp, index, unique } from 'drizzle-orm/pg-core';
import { createId } from '@paralleldrive/cuid2';
import { merchants } from './merchants';

export const merchantCredentials = pgTable(
  'merchant_credentials',
  {
    id: uuid('id').primaryKey().$defaultFn(() => createId()),
    merchantId: uuid('merchant_id').notNull().references(() => merchants.id, { onDelete: 'cascade' }),
    keyHash: text('key_hash').notNull(),
    keyPrefix: varchar('key_prefix', { length: 8 }).notNull(),
    role: text('role', { enum: ['consumer', 'admin'] }).default('consumer').notNull(),
    status: text('status', { enum: ['active', 'revoked', 'pending_revocation'] }).default('active').notNull(),
    version: integer('version').default(1).notNull(),
    revokedAt: timestamp('revoked_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    lastUsedAt: timestamp('last_used_at'),
  },
  (table) => ({
    keyHashIdx: unique('merchant_credentials_key_hash_idx').on(table.keyHash),
    merchantIdIdx: index('merchant_credentials_merchant_id_idx').on(table.merchantId),
    merchantIdStatusIdx: index('merchant_credentials_merchant_id_status_idx').on(table.merchantId, table.status),
  }),
);

export type MerchantCredential = typeof merchantCredentials.$inferSelect;
export type NewMerchantCredential = typeof merchantCredentials.$inferInsert;
