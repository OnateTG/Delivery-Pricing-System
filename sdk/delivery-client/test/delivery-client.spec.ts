import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { DeliveryClient } from '../src/delivery-client';
import type { DeliveryClientConfig, Coordinates } from '../src/types';

vi.mock('axios');

const mockedAxios = axios as any;

describe('DeliveryClient', () => {
  let client: DeliveryClient;
  let mockAdapter: any;

  beforeEach(() => {
    mockAdapter = {
      post: vi.fn(),
    };
    mockedAxios.create.mockReturnValue({
      post: mockAdapter.post,
    });

    client = new DeliveryClient({
      baseUrl: 'https://api.example.com',
      apiKey: 'test-api-key',
    } as DeliveryClientConfig);
  });

  describe('searchLocations', () => {
    it('should search locations with query', async () => {
      mockAdapter.post.mockResolvedValue({ data: { suggestions: [], provider: 'mock' } });

      const result = await client.searchLocations({ query: 'Port Harcourt' });

      expect(mockAdapter.post).toHaveBeenCalledWith('/v1/locations/search', { query: 'Port Harcourt' });
      expect(result.provider).toBe('mock');
    });

    it('should include optional bias and limit', async () => {
      mockAdapter.post.mockResolvedValue({ data: { suggestions: [], provider: 'mock' } });

      await client.searchLocations({
        query: 'Port Harcourt',
        limit: 3,
        bias: {
          circle: {
            center: { latitude: 4.8, longitude: 7.0 },
            radiusMeters: 1000,
          },
        },
      });

      expect(mockAdapter.post).toHaveBeenCalledWith('/v1/locations/search', expect.objectContaining({
        query: 'Port Harcourt',
        limit: 3,
      }));
    });
  });

  describe('resolveSelection', () => {
    it('should resolve a location selection', async () => {
      mockAdapter.post.mockResolvedValue({
        data: {
          provider: 'mock',
          providerReference: 'ref-1',
          formattedAddress: '123 Main St',
          coordinates: { latitude: 4.8, longitude: 7.0 },
          confidence: 'high',
          provenance: 'provider_autocomplete',
          confirmed: true,
        },
      });

      const result = await client.resolveSelection('ref-1', 'token-123');

      expect(mockAdapter.post).toHaveBeenCalledWith('/v1/locations/resolve-selection', {
        providerReference: 'ref-1',
        sessionToken: 'token-123',
      });
      expect(result.formattedAddress).toBe('123 Main St');
    });
  });

  describe('geocode', () => {
    it('should geocode an address', async () => {
      mockAdapter.post.mockResolvedValue({
        data: {
          provider: 'mock',
          providerReference: 'geo-1',
          formattedAddress: '15 Aba Road',
          coordinates: { latitude: 4.8156, longitude: 7.0498 },
          confidence: 'high',
          provenance: 'provider_geocode',
          confirmed: true,
        },
      });

      const result = await client.geocode('15 Aba Road, Port Harcourt', 'en');

      expect(mockAdapter.post).toHaveBeenCalledWith('/v1/locations/geocode', {
        query: '15 Aba Road, Port Harcourt',
        language: 'en',
      });
      expect(result.coordinates.latitude).toBeCloseTo(4.8156);
    });
  });

  describe('reverseGeocode', () => {
    it('should reverse geocode coordinates', async () => {
      mockAdapter.post.mockResolvedValue({
        data: {
          provider: 'mock',
          providerReference: 'rev-1',
          formattedAddress: 'Port Harcourt',
          coordinates: { latitude: 4.8, longitude: 7.0 },
          confidence: 'high',
          provenance: 'provider_reverse_geocode',
          confirmed: true,
        },
      });

      const result = await client.reverseGeocode({ latitude: 4.8, longitude: 7.0 });

      expect(mockAdapter.post).toHaveBeenCalledWith('/v1/locations/reverse', {
        latitude: 4.8,
        longitude: 7.0,
      });
      expect(result.formattedAddress).toBe('Port Harcourt');
    });
  });

  describe('validateLocation', () => {
    it('should validate a location', async () => {
      mockAdapter.post.mockResolvedValue({
        data: { valid: true, confidence: 'high' },
      });

      const result = await client.validateLocation({
        provider: 'mock',
        providerReference: 'ref-1',
        formattedAddress: '123 Main St',
        coordinates: { latitude: 4.8, longitude: 7.0 },
      });

      expect(mockAdapter.post).toHaveBeenCalledWith('/v1/locations/validate', expect.any(Object));
      expect(result.valid).toBe(true);
    });
  });

  describe('calculateRoute', () => {
    it('should calculate a route', async () => {
      mockAdapter.post.mockResolvedValue({
        data: {
          provider: 'mock',
          providerReference: 'route-1',
          distanceMeters: 8400,
          straightLineDistanceMeters: 7200,
          durationSeconds: 1200,
          status: 'ok',
          origin: { latitude: 4.8, longitude: 7.0 },
          destination: { latitude: 4.85, longitude: 7.05 },
          routingProfile: 'pricing',
        },
      });

      const result = await client.calculateRoute({
        origin: { latitude: 4.8, longitude: 7.0 },
        destination: { latitude: 4.85, longitude: 7.05 },
        routingProfile: 'pricing',
      });

      expect(mockAdapter.post).toHaveBeenCalledWith('/v1/routes/calculate', expect.objectContaining({
        origin: { latitude: 4.8, longitude: 7.0 },
        destination: { latitude: 4.85, longitude: 7.05 },
        routingProfile: 'pricing',
      }));
      expect(result.distanceMeters).toBe(8400);
    });
  });

  describe('createQuote', () => {
    it('should create a delivery quote', async () => {
      mockAdapter.post.mockResolvedValue({
        data: {
          id: 'quote-1',
          merchantId: 'merchant-1',
          fulfillmentLocationId: 'loc-1',
          destination: {
            formattedAddress: '15 Aba Road',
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
        },
      });

      const result = await client.createQuote({
        destination: { latitude: 4.85, longitude: 7.05 },
        fulfillmentLocationId: 'loc-1',
        destinationFormattedAddress: '15 Aba Road',
      });

      expect(mockAdapter.post).toHaveBeenCalledWith('/v1/delivery/quote', expect.objectContaining({
        destination: { latitude: 4.85, longitude: 7.05 },
        fulfillmentLocationId: 'loc-1',
      }));
      expect(result.id).toBe('quote-1');
      expect(result.fee.currency).toBe('NGN');
    });
  });

  describe('redeemQuote', () => {
    it('should redeem a quote', async () => {
      mockAdapter.post.mockResolvedValue({
        data: {
          id: 'quote-1',
          status: 'redeemed',
          redeemedAt: '2026-08-16T12:05:00Z',
          redeemedBy: 'order-1',
        },
      });

      const result = await client.redeemQuote({ quoteId: 'quote-1', redeemedBy: 'order-1' });

      expect(mockAdapter.post).toHaveBeenCalledWith('/v1/delivery/quote/quote-1/redeem', {
        redeemedBy: 'order-1',
      });
      expect(result.status).toBe('redeemed');
    });
  });
});