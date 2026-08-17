import type { DeliveryQuote } from '../../../src/shared/types/delivery-quote';

describe('DeliveryQuote', () => {
  it('should be a valid DeliveryQuote shape', () => {
    const quote: DeliveryQuote = {
      id: 'quote-123',
      merchantId: 'merchant-1',
      fulfillmentLocationId: 'loc-1',
      destination: {
        coordinates: { latitude: 4.8, longitude: 7.0 },
        formattedAddress: '123 Main St',
      },
      straightLineDistanceMeters: 7200,
      roadDistanceMeters: 8400,
      durationSeconds: 1200,
      pricingVersion: 1,
      fee: { amountMinor: 2000n, currency: 'USD' },
      locationProvider: 'google',
      locationProviderReference: 'loc-ref-123',
      routingProvider: 'google',
      routingProviderReference: 'route-ref-123',
      fallbackUsed: false,
      signature: 'sig-123',
      expiresAt: '2025-12-31T23:59:59Z',
      status: 'active',
      createdAt: '2025-01-01T00:00:00Z',
    };

    expect(quote.roadDistanceMeters).toBeGreaterThan(quote.straightLineDistanceMeters);
    expect(quote.fee.amountMinor).toBe(2000n);
    expect(quote.status).toBe('active');
  });
});