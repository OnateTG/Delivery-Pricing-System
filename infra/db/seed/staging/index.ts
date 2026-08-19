import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import argon2 from 'argon2';
import { organizations } from '../../../../src/infrastructure/database/schema/organizations';
import { merchants } from '../../../../src/infrastructure/database/schema/merchants';
import { fulfillmentLocations } from '../../../../src/infrastructure/database/schema/fulfillment-locations';
import { deliveryZones } from '../../../../src/infrastructure/database/schema/delivery-zones';
import { deliveryPricingRules } from '../../../../src/infrastructure/database/schema/delivery-pricing-rules';
import { merchantCredentials } from '../../../../src/infrastructure/database/schema/merchant-credentials';

async function generateApiKey(): Promise<string> {
  const prefix = 'gp_test_';
  const random = Array.from({ length: 32 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
  return `${prefix}${random}`;
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_URL is required');
    process.exit(1);
  }

  const pool = new Pool({ connectionString });
  const db = drizzle(pool, {
    schema: {
      organizations,
      merchants,
      fulfillmentLocations,
      deliveryZones,
      deliveryPricingRules,
      merchantCredentials,
    },
  });

  try {
    console.log('=== Staging Bootstrap Seed ===\n');

    // 1. Create organization
    const [org] = await db.insert(organizations).values({
      name: 'Staging Acceptance Test Org',
      description: 'Bootstrap organization for staging acceptance tests',
      status: 'active',
    }).returning();
    console.log(`Created organization: ${org.name} (${org.id})\n`);

    // 2. Create merchant
    const [merchant] = await db.insert(merchants).values({
      name: 'Staging Test Merchant',
      defaultCountryCode: 'US',
      defaultCurrency: 'USD',
      distanceUnit: 'meters',
      geographicBias: '{}',
      status: 'active',
      organizationId: org.id,
    }).returning();
    console.log(`Created merchant: ${merchant.name} (${merchant.id})\n`);

    // 3. Create fulfillment location
    const [location] = await db.insert(fulfillmentLocations).values({
      merchantId: merchant.id,
      name: 'Staging Warehouse',
      formattedAddress: '123 Test Street, Test City, TC 12345',
      location: 'POINT(-122.4194 37.7749)',
      provider: 'mock',
      providerReference: 'staging-location-1',
      isDefault: true,
      status: 'active',
    }).returning();
    console.log(`Created fulfillment location: ${location.name} (${location.id})\n`);

    // 4. Create distance zone
    const [zone] = await db.insert(deliveryZones).values({
      merchantId: merchant.id,
      name: 'Staging Service Zone',
      zoneType: 'distance',
      status: 'active',
      priority: 1,
      minDistanceMeters: 0,
      maxDistanceMeters: 10000,
      fulfillmentLocationId: location.id,
      notes: 'Bootstrap zone for staging acceptance tests',
    }).returning();
    console.log(`Created zone: ${zone.name} (${zone.id})\n`);

    // 5. Create pricing rule
    const [rule] = await db.insert(deliveryPricingRules).values({
      merchantId: merchant.id,
      zoneId: zone.id,
      pricingVersion: 1,
      priority: 0,
      minDistanceMeters: 0,
      maxDistanceMeters: 10000,
      feeMinor: 2000,
      currency: 'USD',
      effectiveFrom: new Date(),
    }).returning();
    console.log(`Created pricing rule: v${rule.pricingVersion} ${rule.minDistanceMeters}-${rule.maxDistanceMeters}m = ${rule.feeMinor} ${rule.currency} (${rule.id})\n`);

    // 6. Generate and store admin credential
    const adminApiKey = await generateApiKey();
    const adminKeyHash = await argon2.hash(adminApiKey);
    const [adminCred] = await db.insert(merchantCredentials).values({
      merchantId: merchant.id,
      keyHash: adminKeyHash,
      keyPrefix: adminApiKey.slice(0, 8),
      role: 'admin',
      status: 'active',
      version: 1,
    }).returning();
    console.log(`Created admin credential: ${adminCred.id}\n`);

    // 7. Generate and store consumer credential
    const consumerApiKey = await generateApiKey();
    const consumerKeyHash = await argon2.hash(consumerApiKey);
    const [consumerCred] = await db.insert(merchantCredentials).values({
      merchantId: merchant.id,
      keyHash: consumerKeyHash,
      keyPrefix: consumerApiKey.slice(0, 8),
      role: 'consumer',
      status: 'active',
      version: 1,
    }).returning();
    console.log(`Created consumer credential: ${consumerCred.id}\n`);

    console.log('=== Staging Bootstrap Complete ===\n');
    console.log('=== SAVE THESE KEYS — they will not be shown again ===\n');
    console.log(`ADMIN_API_KEY=${adminApiKey}`);
    console.log(`CONSUMER_API_KEY=${consumerApiKey}`);
    console.log('\n=== Test IDs ===');
    console.log(`organizationId=${org.id}`);
    console.log(`merchantId=${merchant.id}`);
    console.log(`fulfillmentLocationId=${location.id}`);
    console.log(`zoneId=${zone.id}`);
    console.log(`pricingRuleId=${rule.id}`);
    console.log('\nUse these credentials with header: X-Delivery-Api-Key');

  } catch (error) {
    console.error('Staging bootstrap failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();
