import nock from 'nock';
import { DeliveryClient } from '../src/delivery-client';

const BASE_URL = 'http://localhost:3000';
const API_KEY = 'test-api-key';

async function runSmoke() {
  nock.cleanAll();
  const scope = nock(BASE_URL)
    .post('/v1/locations/search', { query: 'Port Harcourt', limit: 1 })
    .reply(200, {
      suggestions: [
        {
          providerReference: 'location-1',
          formattedAddress: '15 Aba Road, Port Harcourt',
          confidence: 'high',
          placeType: 'address',
        },
      ],
      provider: 'mock',
    })
    .post('/v1/locations/resolve-selection', { providerReference: 'location-1' })
    .reply(200, {
      provider: 'mock',
      providerReference: 'location-1',
      formattedAddress: '15 Aba Road, Port Harcourt',
      coordinates: { latitude: 4.8156, longitude: 7.0498 },
      components: { country: 'NG', city: 'Port Harcourt' },
      confidence: 'high',
      provenance: 'provider_geocode',
      confirmed: true,
    })
    .post('/v1/routes/calculate', {
      origin: { latitude: 4.8, longitude: 7.0 },
      destination: { latitude: 4.85, longitude: 7.05 },
      routingProfile: 'pricing',
    })
    .reply(200, {
      provider: 'mock',
      providerReference: 'route-1',
      distanceMeters: 8400,
      straightLineDistanceMeters: 7200,
      durationSeconds: 1200,
      status: 'ok',
      origin: { latitude: 4.8, longitude: 7.0 },
      destination: { latitude: 4.85, longitude: 7.05 },
      routingProfile: 'pricing',
    })
    .post('/v1/delivery/quote', {
      destination: { latitude: 4.85, longitude: 7.05 },
      fulfillmentLocationId: 'loc-1',
      destinationFormattedAddress: '15 Aba Road, Port Harcourt',
    })
    .reply(200, {
      id: 'quote-1',
      merchantId: 'merchant-1',
      fulfillmentLocationId: 'loc-1',
      destination: {
        formattedAddress: '15 Aba Road, Port Harcourt',
        coordinates: { latitude: 4.85, longitude: 7.05 },
      },
      straightLineDistanceMeters: 5000,
      roadDistanceMeters: 8400,
      durationSeconds: 1200,
      zoneId: 'zone-1',
      pricingVersion: 'v1',
      fee: { amountMinor: 500, currency: 'NGN' },
      expiresAt: '2026-08-16T13:00:00Z',
      signature: 'sig-123',
      fallbackUsed: false,
    })
    .post('/v1/delivery/quote/quote-1/redeem', { redeemedBy: 'order-1' })
    .reply(200, {
      id: 'quote-1',
      status: 'redeemed',
      redeemedAt: '2026-08-16T12:05:00Z',
      redeemedBy: 'order-1',
    });

  const client = new DeliveryClient({
    baseUrl: BASE_URL,
    apiKey: API_KEY,
  });

  console.log('Running sample app smoke test...');

  const searchResult = await client.searchLocations({ query: 'Port Harcourt', limit: 1 });
  console.log(`searchLocations: found ${searchResult.suggestions.length} suggestion(s)`);

  const resolved = await client.resolveSelection(searchResult.suggestions[0].providerReference);
  console.log(`resolveSelection: ${resolved.formattedAddress} at ${resolved.coordinates.latitude},${resolved.coordinates.longitude}`);

  const route = await client.calculateRoute({
    origin: { latitude: 4.8, longitude: 7.0 },
    destination: { latitude: 4.85, longitude: 7.05 },
    routingProfile: 'pricing',
  });
  console.log(`calculateRoute: ${route.distanceMeters}m in ${route.durationSeconds}s`);

  const quote = await client.createQuote({
    destination: { latitude: 4.85, longitude: 7.05 },
    fulfillmentLocationId: 'loc-1',
    destinationFormattedAddress: '15 Aba Road, Port Harcourt',
  });
  console.log(`createQuote: ${quote.id} fee=${quote.fee.amountMinor} ${quote.fee.currency}`);

  const redeemed = await client.redeemQuote({ quoteId: quote.id, redeemedBy: 'order-1' });
  console.log(`redeemQuote: status=${redeemed.status}`);

  if (!scope.isDone()) {
    throw new Error('Not all nock interceptors were called');
  }

  console.log('Sample app smoke test passed.');
}

runSmoke().catch((err) => {
  console.error('Sample app smoke test failed:', err);
  process.exit(1);
});