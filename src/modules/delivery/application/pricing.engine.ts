import { Injectable } from '@nestjs/common';
import { eq, and, sql, desc } from 'drizzle-orm';
import type { DeliveryPricingRule } from '../../../infrastructure/database/schema/delivery-pricing-rules';
import { deliveryPricingRules } from '../../../infrastructure/database/schema/delivery-pricing-rules';
import type { Money } from '../../../shared/types/money';

export type PricingResult = {
  fee: Money;
  rule: DeliveryPricingRule;
};

@Injectable()
export class PricingEngine {
  async price(
    merchantId: string,
    zoneId: string | null,
    roadDistanceMeters: number,
    pricingVersion: number,
    db: any,
  ): Promise<PricingResult> {
    let rule: DeliveryPricingRule | undefined;

    if (zoneId) {
      rule = await this.findRule(merchantId, zoneId, pricingVersion, roadDistanceMeters, db);
    }

    if (!rule) {
      rule = await this.findFallbackRule(merchantId, pricingVersion, roadDistanceMeters, db);
    }

    if (!rule) {
      throw new Error('No pricing rule found for zone');
    }

    return {
      fee: {
        amountMinor: BigInt(rule.feeMinor),
        currency: rule.currency,
      },
      rule,
    };
  }

  private async findRule(
    merchantId: string,
    zoneId: string,
    pricingVersion: number,
    distanceMeters: number,
    db: any,
  ): Promise<DeliveryPricingRule | undefined> {
    const result = await db
      .select()
      .from(deliveryPricingRules)
      .where(
        and(
          eq(deliveryPricingRules.merchantId, merchantId),
          eq(deliveryPricingRules.zoneId, zoneId),
          eq(deliveryPricingRules.pricingVersion, pricingVersion),
          sql`${distanceMeters} BETWEEN ${deliveryPricingRules.minDistanceMeters} AND ${deliveryPricingRules.maxDistanceMeters}`,
        ),
      )
      .orderBy(desc(deliveryPricingRules.priority), desc(deliveryPricingRules.effectiveFrom), deliveryPricingRules.id)
      .limit(1);

    return result[0];
  }

  private async findFallbackRule(
    merchantId: string,
    pricingVersion: number,
    distanceMeters: number,
    db: any,
  ): Promise<DeliveryPricingRule | undefined> {
    const result = await db
      .select()
      .from(deliveryPricingRules)
      .where(
        and(
          eq(deliveryPricingRules.merchantId, merchantId),
          sql`${deliveryPricingRules.zoneId} IS NULL`,
          eq(deliveryPricingRules.pricingVersion, pricingVersion),
          sql`${distanceMeters} BETWEEN ${deliveryPricingRules.minDistanceMeters} AND ${deliveryPricingRules.maxDistanceMeters}`,
        ),
      )
      .orderBy(desc(deliveryPricingRules.priority), desc(deliveryPricingRules.effectiveFrom), deliveryPricingRules.id)
      .limit(1);

    return result[0];
  }
}