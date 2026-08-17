# `@geopricer/delivery-client`

TypeScript SDK for the Geopricer delivery pricing API.

## Installation

```bash
npm install @geopricer/delivery-client
```

## Usage

```ts
import { DeliveryClient } from '@geopricer/delivery-client';

const client = new DeliveryClient({
  baseUrl: 'https://api.example.com',
  apiKey: 'your-api-key',
});

// Search locations
const searchResult = await client.searchLocations({ query: 'Port Harcourt' });

// Resolve a selection
const location = await client.resolveSelection(searchResult.suggestions[0].providerReference);

// Geocode an address
const geocoded = await client.geocode('15 Aba Road, Port Harcourt');

// Calculate a route
const route = await client.calculateRoute({
  origin: { latitude: 4.8, longitude: 7.0 },
  destination: { latitude: 4.85, longitude: 7.05 },
  routingProfile: 'pricing',
});

// Create a delivery quote
const quote = await client.createQuote({
  destination: { latitude: 4.85, longitude: 7.05 },
  fulfillmentLocationId: 'loc-1',
});

// Redeem a quote
const redeemed = await client.redeemQuote({ quoteId: quote.id, redeemedBy: 'order-1' });
```

## Leaflet Embed

See `snippet/leaflet-embed.html` for a drop-in map-based address picker.

## Sample App

See `example/smoke.ts` for a working smoke test.
