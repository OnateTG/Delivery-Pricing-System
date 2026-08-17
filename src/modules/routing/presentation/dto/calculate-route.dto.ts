import { z } from 'zod';

export const CalculateRouteSchema = z.object({
  origin: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  destination: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  routingProfile: z.enum(['pricing', 'eta']).optional(),
  departAt: z.string().optional(),
  alternatives: z.boolean().optional(),
});

export type CalculateRouteInput = z.infer<typeof CalculateRouteSchema>;