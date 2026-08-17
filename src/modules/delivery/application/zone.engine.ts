import { Injectable } from '@nestjs/common';
import { eq, and, desc, sql } from 'drizzle-orm';
import type { DeliveryZone } from '../../../infrastructure/database/schema/delivery-zones';
import { deliveryZones } from '../../../infrastructure/database/schema/delivery-zones';
import type { Coordinates } from '../../../shared/types/coordinates';
import { OutsideServiceAreaError } from '../../../shared/errors/provider.errors';

export type ResolvedZone = {
  zone: DeliveryZone;
  distanceFromOriginMeters?: number;
};

@Injectable()
export class ZoneEngine {
  async resolve(
    merchantId: string,
    fulfillmentLocationId: string | undefined,
    destination: Coordinates,
    roadDistanceMeters: number,
    db: any,
  ): Promise<ResolvedZone> {
    const destinationPoint = `POINT(${destination.longitude} ${destination.latitude})`;

    const polygonZones = await db
      .select()
      .from(deliveryZones)
      .where(
        and(
          eq(deliveryZones.merchantId, merchantId),
          eq(deliveryZones.status, 'active'),
          eq(deliveryZones.zoneType, 'polygon'),
          sql`ST_Contains(${deliveryZones.area}, ST_GeogFromText(${destinationPoint}))`,
        ),
      )
      .orderBy(desc(deliveryZones.priority))
      .limit(1);

    if (polygonZones.length > 0) {
      return { zone: polygonZones[0] };
    }

    const distanceQuery = db
      .select()
      .from(deliveryZones)
      .where(
        and(
          eq(deliveryZones.merchantId, merchantId),
          eq(deliveryZones.status, 'active'),
          eq(deliveryZones.zoneType, 'distance'),
          sql`${roadDistanceMeters} BETWEEN ${deliveryZones.minDistanceMeters} AND ${deliveryZones.maxDistanceMeters}`,
        ),
      )
      .orderBy(desc(deliveryZones.priority));

    if (fulfillmentLocationId) {
      const fulfillmentZones = await distanceQuery.where(
        eq(deliveryZones.fulfillmentLocationId, fulfillmentLocationId),
      );
      if (fulfillmentZones.length > 0) {
        return { zone: fulfillmentZones[0], distanceFromOriginMeters: roadDistanceMeters };
      }
    }

    const merchantWideZones = await distanceQuery.where(
      sql`${deliveryZones.fulfillmentLocationId} IS NULL`,
    );

    if (merchantWideZones.length > 0) {
      return { zone: merchantWideZones[0], distanceFromOriginMeters: roadDistanceMeters };
    }

    throw new OutsideServiceAreaError();
  }
}