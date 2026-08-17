import { pgTable, bigserial, text, boolean, integer, uuid, timestamp, index } from 'drizzle-orm/pg-core';
import { createId } from '@paralleldrive/cuid2';
import { merchants } from './merchants';

export const providerCallAudit = pgTable(
  'provider_call_audit',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    provider: text('provider').notNull(),
    capability: text('capability').notNull(),
    merchantId: uuid('merchant_id').references(() => merchants.id),
    success: boolean('success').notNull(),
    latencyMs: integer('latency_ms'),
    errorCode: text('error_code'),
    fallbackTriggered: boolean('fallback_triggered').default(false).notNull(),
    requestId: uuid('request_id').notNull().$defaultFn(() => createId()),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    providerCapabilityCreatedAtIdx: index('provider_call_audit_provider_capability_created_at_idx').on(
      table.provider,
      table.capability,
      table.createdAt,
    ),
  }),
);

export type ProviderCallAudit = typeof providerCallAudit.$inferSelect;
export type NewProviderCallAudit = typeof providerCallAudit.$inferInsert;