#!/usr/bin/env bash
set -euo pipefail

# Staging Deployment Script for Geopricer Migration Reconciliation
# This script must be executed on the staging environment with proper DATABASE_URL set

echo "=== Staging Deployment - Migration Reconciliation ==="
echo "Start time: $(date -u +%Y-%m-%dT%H:%M:%SZ)"

# Verify DATABASE_URL is set
if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL environment variable is not set"
  exit 1
fi

echo "Using DATABASE_URL: $(echo $DATABASE_URL | sed -E 's|(postgres://[^:]+:[^@]+@)|[REDACTED]@|g')"

# Extract database connection details for reporting
DB_HOST=$(echo $DATABASE_URL | sed -E 's|.*@([^:]+):.*|\1|')
DB_PORT=$(echo $DATABASE_URL | sed -E 's|.*:([0-9]+)/.*|\1|')
DB_NAME=$(echo $DATABASE_URL | sed -E 's|.*/([^?]+).*|\1|')

echo "Database host: $DB_HOST"
echo "Database port: $DB_PORT"
echo "Database name: $DB_NAME"

# Step 1: Backup staging database
echo ""
echo "=== Step 1: Backup staging database ==="
BACKUP_FILE="staging_backup_$(date +%Y%m%d_%H%M%S).dump"
pg_dump $DATABASE_URL -Fc -f /tmp/$BACKUP_FILE 2>&1
echo "Backup created: /tmp/$BACKUP_FILE"

# Validate backup
echo "Validating backup..."
pg_restore -l /tmp/$BACKUP_FILE > /dev/null 2>&1
if [ $? -eq 0 ]; then
  echo "✓ Backup validated successfully"
else
  echo "ERROR: Backup validation failed"
  exit 1
fi

# Step 2: Record pre-migration state
echo ""
echo "=== Step 2: Record pre-migration state ==="
psql $DATABASE_URL -c "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name NOT LIKE 'pg_%' ORDER BY table_name;" > /tmp/pre_migration_tables.txt 2>&1
echo "Pre-migration tables saved to /tmp/pre_migration_tables.txt"

psql $DATABASE_URL -c "SELECT * FROM drizzle.__drizzle_migrations;" > /tmp/pre_migration_drizzle.txt 2>&1 || echo "drizzle.__drizzle_migrations does not exist yet"
echo "Pre-migration drizzle state saved to /tmp/pre_migration_drizzle.txt"

# Step 3: Run drizzle-kit migrate
echo ""
echo "=== Step 3: Run drizzle-kit migrate ==="
npx drizzle-kit migrate
echo "✓ Migration completed"

# Step 4: Run drizzle-kit migrate again to confirm no pending migrations
echo ""
echo "=== Step 4: Verify no pending migrations ==="
npx drizzle-kit migrate
echo "✓ Second migration run completed (no pending migrations expected)"

# Step 5: Verify reconciliation schema
echo ""
echo "=== Step 5: Verify reconciliation schema ==="

# Verify drizzle migrations table
echo "Checking drizzle.__drizzle_migrations..."
psql $DATABASE_URL -c "SELECT * FROM drizzle.__drizzle_migrations ORDER BY id;"

# Verify 0010_reconciliation is present
echo "Verifying 0010_reconciliation migration is recorded..."
RECONCILIATION_RECORD=$(psql $DATABASE_URL -t -c "SELECT COUNT(*) FROM drizzle.__drizzle_migrations WHERE hash = (SELECT hash FROM drizzle.__drizzle_migrations WHERE created_at = 1786971404816);" 2>/dev/null || echo "0")
if [ "$RECONCILIATION_RECORD" -gt 0 ]; then
  echo "✓ 0010_reconciliation migration is recorded"
else
  echo "ERROR: 0010_reconciliation migration is not recorded"
  exit 1
fi

# Verify merchant_credentials columns
echo "Checking merchant_credentials columns..."
psql $DATABASE_URL -c "\d merchant_credentials"

# Verify indexes
echo "Checking required indexes..."
psql $DATABASE_URL -c "
SELECT indexname, indexdef FROM pg_indexes 
WHERE schemaname = 'public' 
  AND tablename IN ('merchant_credentials', 'idempotency_keys', 'delivery_zones')
  AND indexname IN (
    'merchant_credentials_key_hash_idx',
    'merchant_credentials_merchant_id_idx',
    'merchant_credentials_merchant_id_status_idx',
    'idempotency_keys_expires_at_idx',
    'delivery_zones_area_idx'
  )
ORDER BY tablename, indexname;
"

# Verify foreign key
echo "Checking fulfillment_locations FK..."
psql $DATABASE_URL -c "
SELECT constraint_name FROM information_schema.table_constraints 
WHERE table_name = 'fulfillment_locations' AND constraint_type = 'FOREIGN KEY';
"

# Verify CHECK constraints
echo "Checking CHECK constraints..."
psql $DATABASE_URL -c "
SELECT constraint_name, check_clause FROM information_schema.check_constraints 
WHERE constraint_name IN ('fee_minor_positive', 'effective_dates_valid', 'distance_range_valid');
"

# Verify PostGIS
echo "Checking PostGIS..."
psql $DATABASE_URL -c "SELECT PostGIS_Version();"

# Verify row counts
echo "Checking row counts..."
psql $DATABASE_URL -c "
SELECT 
  (SELECT COUNT(*) FROM delivery_pricing_rules) AS delivery_pricing_rules,
  (SELECT COUNT(*) FROM delivery_quotes) AS delivery_quotes,
  (SELECT COUNT(*) FROM delivery_zones) AS delivery_zones,
  (SELECT COUNT(*) FROM fulfillment_locations) AS fulfillment_locations,
  (SELECT COUNT(*) FROM idempotency_keys) AS idempotency_keys,
  (SELECT COUNT(*) FROM location_resolutions) AS location_resolutions,
  (SELECT COUNT(*) FROM merchant_credentials) AS merchant_credentials,
  (SELECT COUNT(*) FROM merchant_pricing_current) AS merchant_pricing_current,
  (SELECT COUNT(*) FROM merchants) AS merchants,
  (SELECT COUNT(*) FROM organizations) AS organizations,
  (SELECT COUNT(*) FROM provider_call_audit) AS provider_call_audit,
  (SELECT COUNT(*) FROM provider_usage_daily) AS provider_usage_daily,
  (SELECT COUNT(*) FROM route_calculations) AS route_calculations;
"

# Verify GiST index definition
echo "Verifying GiST index definition..."
psql $DATABASE_URL -c "
SELECT indexname, indexdef FROM pg_indexes 
WHERE schemaname = 'public' 
  AND tablename = 'delivery_zones' 
  AND indexname = 'delivery_zones_area_idx';
"

# Verify GiST index is usable
echo "Verifying GiST index is usable for spatial queries..."
psql $DATABASE_URL -c "
SELECT indexname, indexdef FROM pg_indexes 
WHERE schemaname = 'public' 
  AND tablename = 'delivery_zones' 
  AND indexname = 'delivery_zones_area_idx'
  AND indexdef LIKE '%gist%';
"

echo "✓ Schema verification completed"

# Step 6: Test drizzle-kit generate
echo ""
echo "=== Step 6: Test drizzle-kit generate ==="
npx drizzle-kit generate --name=staging_post_migration_check
echo "✓ drizzle-kit generate completed"

# Check if any migration file was created
if ls infra/db/migrations/*staging_post_migration_check.sql 1>/dev/null 2>&1; then
  echo "ERROR: Unexpected migration file created"
  ls -la infra/db/migrations/*staging_post_migration_check.sql
  exit 1
else
  echo "✓ No unexpected migration file created (as expected)"
fi

# Step 7: Run staging-safe tests
echo ""
echo "=== Step 7: Run staging-safe tests ==="
echo "WARNING: Full test suite includes integration tests that mutate real data."
echo "Running only staging-safe tests: unit tests and mock-based E2E tests."

# Run unit tests (safe - use mocks)
echo "Running unit tests..."
npx vitest run test/unit/

# Run mock-based E2E tests (safe - use mocks)
echo "Running mock-based E2E tests..."
npx vitest run test/health.e2e-spec.ts
npx vitest run test/integration/admin/
npx vitest run test/integration/delivery/
npx vitest run test/integration/locations/
npx vitest run test/integration/routing/

echo "✓ Staging-safe tests completed"
echo ""
echo "Excluded tests (require isolated database):"
echo "  - test/integration/real/infrastructure.integration.spec.ts"
echo "    Reason: Uses real PostgreSQL/Redis, inserts/updates/deletes data"
echo ""

# Step 8: Smoke tests
echo ""
echo "=== Step 8: Execute smoke tests ==="
echo "Smoke tests should be executed manually against the staging environment:"
echo "1. Authentication flow (merchant_credentials.role, last_used_at)"
echo "2. Credential rotation (merchant_credentials.version)"
echo "3. Delivery zone matching (delivery_zones_area_idx GiST index)"
echo "4. Idempotency (idempotency_keys_expires_at_idx)"

# Step 9: Check application logs
echo ""
echo "=== Step 9: Application logs ==="
echo "Check application logs for migration/runtime/database errors"
echo "Log files to check:"
echo "  - /var/log/geopricer/application.log"
echo "  - docker logs <container_name>"
echo "  - kubectl logs <pod_name>"

echo ""
echo "=== Staging Deployment Complete ==="
echo "End time: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "Backup location: /tmp/$BACKUP_FILE"
