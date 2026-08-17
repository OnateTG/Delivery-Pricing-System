import { pgTable, uuid, text, boolean, timestamp, jsonb, index } from 'drizzle-orm/pg-core';
import { customType } from 'drizzle-orm/pg-core/columns';
import { createId } from '@paralleldrive/cuid2';
import { merchants } from './merchants';

const geographyPoint = customType({
  dataType: () => 'geography(Point,4326)',
  toDriver: (value: unknown) => value,
  fromDriver: (value: unknown) => value,
});

export const locationResolutions = pgTable(
  'location_resolutions',
  {
    id: uuid('id').primaryKey().$defaultFn(() => createId()),
    merchantId: uuid('merchant_id')
      .notNull()
      .references(() => merchants.id),
    provider: text('provider').notNull(),
    providerReference: text('provider_reference'),
    rawQuery: text('raw_query'),
    formattedAddress: text('formatted_address').notNull(),
    location: geographyPoint('location').notNull(),
    country: text('country'),
    state: text('state'),
    city: text('city'),
    locality: text('locality'),
    district: text('district'),
    postalCode: text('postal_code'),
    placeType: text('place_type'),
    confidence: text('confidence', { enum: ['high', 'medium', 'low'] }).notNull(),
    confidenceEvidence: jsonb('confidence_evidence'),
    provenance: text('provenance', {
      enum: ['provider_autocomplete', 'provider_geocode', 'provider_reverse_geocode', 'map_pin', 'manual_coordinate'],
    }).notNull(),
    confirmed: boolean('confirmed').default(false).notNull(),
    rawProviderPayload: jsonb('raw_provider_payload'),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }).notNull(),
  },
  (table) => ({
    providerReferenceIdx: index('location_resolutions_provider_reference_idx').on(table.provider, table.providerReference),
    merchantResolvedAtIdx: index('location_resolutions_merchant_resolved_at_idx').on(table.merchantId, table.resolvedAt),
  }),
);

export type LocationResolution = typeof locationResolutions.$inferSelect;
export type NewLocationResolution = typeof locationResolutions.$inferInsert;