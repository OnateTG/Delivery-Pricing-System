import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { merchants, fulfillmentLocations, deliveryZones, deliveryPricingRules } from '../../../../src/infrastructure/database/schema';
import { nigeriaRiversFixture } from './nigeria-rivers.fixture';

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_URL is required');
    process.exit(1);
  }

  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema: { merchants, fulfillmentLocations, deliveryZones, deliveryPricingRules } });

  const fixture = nigeriaRiversFixture;

  console.log('Seeding Nigeria/Rivers fixture...');

  const [merchant] = await db.insert(merchants).values({
    name: fixture.merchant.name,
    defaultCountryCode: fixture.merchant.defaultCountryCode,
    defaultCurrency: fixture.merchant.defaultCurrency,
    distanceUnit: fixture.merchant.distanceUnit,
    geographicBias: fixture.merchant.geographicBias,
    status: fixture.merchant.status,
  }).returning();

  console.log(`Created merchant: ${merchant.name} (${merchant.id})`);

  const locationIds: string[] = [];
  for (const location of fixture.fulfillmentLocations) {
    const [created] = await db.insert(fulfillmentLocations).values({
      merchantId: merchant.id,
      name: location.name,
      formattedAddress: location.formattedAddress,
      location: `POINT(${location.longitude} ${location.latitude})`,
      provider: location.provider,
      providerReference: location.providerReference,
      isDefault: location.isDefault,
      status: location.status,
    }).returning();
    locationIds.push(created.id);
    console.log(`Created fulfillment location: ${location.name} (${created.id})`);
  }

  const zoneIds: string[] = [];
  for (const zone of fixture.zones) {
    const [created] = await db.insert(deliveryZones).values({
      merchantId: merchant.id,
      name: zone.name,
      zoneType: zone.zoneType,
      status: zone.status,
      priority: zone.priority,
      area: (zone as any).area ? `POLYGON((${(zone as any).area}))` : null,
      minDistanceMeters: zone.minDistanceMeters,
      maxDistanceMeters: zone.maxDistanceMeters,
      fulfillmentLocationId: (zone as any).fulfillmentLocationId || locationIds[0],
      notes: zone.notes,
    }).returning();
    zoneIds.push(created.id);
    console.log(`Created zone: ${zone.name} (${created.id})`);
  }

  for (const rule of fixture.pricingRules) {
    const [created] = await db.insert(deliveryPricingRules).values({
      merchantId: merchant.id,
      zoneId: rule.zoneId || zoneIds[0],
      pricingVersion: rule.pricingVersion,
      minDistanceMeters: rule.minDistanceMeters,
      maxDistanceMeters: rule.maxDistanceMeters,
      feeMinor: rule.feeMinor,
      currency: rule.currency,
      effectiveFrom: new Date(rule.effectiveFrom),
      effectiveTo: rule.effectiveTo ? new Date(rule.effectiveTo) : null,
    }).returning();
    console.log(`Created pricing rule: v${rule.pricingVersion} ${rule.minDistanceMeters}-${rule.maxDistanceMeters}m = ${rule.feeMinor} ${rule.currency}`);
  }

  console.log('Seed completed successfully');
  await pool.end();
}

main().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});