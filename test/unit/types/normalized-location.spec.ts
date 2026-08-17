import type { NormalizedLocation } from '../../../src/shared/types/normalized-location';

describe('NormalizedLocation', () => {
  it('should be a valid NormalizedLocation shape', () => {
    const location: NormalizedLocation = {
      provider: 'google',
      providerReference: 'ref-123',
      formattedAddress: '123 Main St',
      coordinates: { latitude: 4.8, longitude: 7.0 },
      components: {
        country: 'NG',
        city: 'Port Harcourt',
      },
      confidence: 'high',
      provenance: 'provider_autocomplete',
      confirmed: true,
    };

    expect(location.provider).toBe('google');
    expect(location.confirmed).toBe(true);
    expect(location.components.country).toBe('NG');
  });
});