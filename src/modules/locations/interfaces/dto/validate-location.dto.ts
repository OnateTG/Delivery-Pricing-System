import { z } from 'zod';

export const ValidateLocationSchema = z.object({
  providerReference: z.string().min(1).optional(),
  coordinates: z
    .object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    })
    .optional(),
  formattedAddress: z.string().optional(),
}).refine((data) => data.providerReference || data.coordinates, {
  message: 'Either providerReference or coordinates must be provided',
});

export type ValidateLocationInput = z.infer<typeof ValidateLocationSchema>;