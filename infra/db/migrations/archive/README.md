# Archived Migrations

These migrations were generated during early development but were **never applied** to any database.

## Why archived?

The project originally bootstrapped its database using `drizzle-kit push`, which creates schema directly from the Drizzle ORM definitions without executing migration files. As a result:

- Migrations 0002–0008 were generated at various points but never executed
- The development database at `localhost:5433/geopricer` was bootstrapped via `push`
- The production database was initialized from the same development database
- Running these migrations now would either fail (objects already exist) or create duplicate objects

## Reconciliation

The single authoritative baseline migration is `0010_reconciliation.sql`, which:

- Adds missing columns (`role`, `version`, `last_used_at`) to `merchant_credentials`
- Adds missing indexes (`merchant_credentials_key_hash_idx`, `merchant_credentials_merchant_id_idx`, `merchant_credentials_merchant_id_status_idx`, `idempotency_keys_expires_at_idx`, `delivery_zones_area_idx`)
- Adds missing foreign key (`fulfillment_locations_merchant_id_fk`)
- Adds required CHECK constraints (`fee_minor_positive`, `effective_dates_valid`, `distance_range_valid`)
- Creates `drizzle.__drizzle_migrations` table for future migration tracking

## Do NOT apply these archived migrations

They are preserved for historical reference only. The baseline migration `0010_reconciliation.sql` supersedes all of them.

## Restoration

If needed, these files can be restored to `infra/db/migrations/` and the `_journal.json` can be updated accordingly. However, this is not recommended unless rebuilding the migration history from scratch.
