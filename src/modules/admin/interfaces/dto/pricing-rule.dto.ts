import { z } from 'zod';

export const CreatePricingRuleSchema = z.object({
  zoneId: z.string().uuid().optional(),
  pricingVersion: z.number().int().positive(),
  priority: z.number().int().optional(),
  minDistanceMeters: z.number().int().nonnegative(),
  maxDistanceMeters: z.number().int().nonnegative(),
  feeMinor: z.number().int().nonnegative(),
  currency: z.string().length(3),
  effectiveFrom: z.string().datetime(),
  effectiveTo: z.string().datetime().optional(),
});

export type CreatePricingRuleInput = z.infer<typeof CreatePricingRuleSchema>;

export const UpdatePricingRuleSchema = z.object({
  zoneId: z.string().uuid().optional(),
  pricingVersion: z.number().int().positive().optional(),
  priority: z.number().int().optional(),
  minDistanceMeters: z.number().int().nonnegative().optional(),
  maxDistanceMeters: z.number().int().nonnegative().optional(),
  feeMinor: z.number().int().nonnegative().optional(),
  currency: z.string().length(3).optional(),
  effectiveFrom: z.string().datetime().optional(),
  effectiveTo: z.string().datetime().optional(),
});

export type UpdatePricingRuleInput = z.infer<typeof UpdatePricingRuleSchema>;