import { ZoneEngine } from '../../../src/modules/delivery/application/zone.engine';
import { OutsideServiceAreaError } from '../../../src/shared/errors/provider.errors';

function createQueryBuilder(results: any[]) {
  const builder: any = {
    results,
    from() {
      return this;
    },
    where() {
      return this;
    },
    orderBy() {
      return this;
    },
    async limit() {
      return this.results;
    },
  };
  builder.then = async (resolve: (value: any[]) => void) => resolve(builder.results);
  return builder;
}

describe('ZoneEngine', () => {
  let zoneEngine: ZoneEngine;

  beforeEach(() => {
    zoneEngine = new ZoneEngine();
  });

  describe('polygon zones', () => {
    it('should return highest priority polygon zone containing destination', async () => {
      const polygonZone = { id: 'zone-1', priority: 2 };
      const mockDb = {
        select: () => createQueryBuilder([polygonZone]),
      };

      const result = await zoneEngine.resolve('merchant-1', undefined, { latitude: 4.8, longitude: 7.0 }, 0, mockDb as any);

      expect(result.zone.id).toBe('zone-1');
    });
  });

  describe('distance zones', () => {
    it('should return fulfillment-location-specific distance zone', async () => {
      const distanceZone = { id: 'zone-2', fulfillmentLocationId: 'fl-1' };
      let selectCount = 0;
      const mockDb = {
        select: () => {
          selectCount++;
          if (selectCount === 1) {
            return createQueryBuilder([]);
          }
          return createQueryBuilder([distanceZone]);
        },
      };

      const result = await zoneEngine.resolve('merchant-1', 'fl-1', { latitude: 4.85, longitude: 7.05 }, 2500, mockDb as any);

      expect(result.zone.id).toBe('zone-2');
      expect(result.distanceFromOriginMeters).toBe(2500);
    });

    it('should fallback to merchant-wide distance zone', async () => {
      const merchantWideZone = { id: 'zone-3', fulfillmentLocationId: null };
      let selectCount = 0;
      const mockDb = {
        select: () => {
          selectCount++;
          if (selectCount === 1) {
            return createQueryBuilder([]);
          }
          return createQueryBuilder([merchantWideZone]);
        },
      };

      const result = await zoneEngine.resolve('merchant-1', undefined, { latitude: 4.9, longitude: 7.1 }, 3000, mockDb as any);

      expect(result.zone.id).toBe('zone-3');
    });
  });

  describe('no zone matched', () => {
    it('should throw OutsideServiceAreaError', async () => {
      const mockDb = {
        select: () => createQueryBuilder([]),
      };

      await expect(zoneEngine.resolve('merchant-1', undefined, { latitude: 4.8, longitude: 7.0 }, 0, mockDb as any))
        .rejects.toThrow(OutsideServiceAreaError);
    });
  });
});