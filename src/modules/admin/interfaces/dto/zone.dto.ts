import { z } from 'zod';

export const CreateZoneSchema = z.object({
  name: z.string().min(1),
  zoneType: z.enum(['distance', 'polygon']),
  status: z.enum(['active', 'inactive']).default('active'),
  priority: z.number().int().default(0),
  area: z.string().optional(),
  minDistanceMeters: z.number().int().nonnegative().optional(),
  maxDistanceMeters: z.number().int().nonnegative().optional(),
  fulfillmentLocationId: z.string().uuid().optional(),
  notes: z.string().optional(),
});

export type CreateZoneInput = z.infer<typeof CreateZoneSchema>;

export const UpdateZoneSchema = z.object({
  name: z.string().min(1).optional(),
  zoneType: z.enum(['distance', 'polygon']).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  priority: z.number().int().optional(),
  area: z.string().optional(),
  minDistanceMeters: z.number().int().nonnegative().optional(),
  maxDistanceMeters: z.number().int().nonnegative().optional(),
  fulfillmentLocationId: z.string().uuid().optional(),
  notes: z.string().optional(),
});

export type UpdateZoneInput = z.infer<typeof UpdateZoneSchema>;