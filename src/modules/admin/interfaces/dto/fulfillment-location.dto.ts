import { z } from 'zod';

export const CreateFulfillmentLocationSchema = z.object({
  name: z.string().min(1),
  formattedAddress: z.string().min(1),
  location: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  provider: z.string().optional(),
  providerReference: z.string().optional(),
  isDefault: z.boolean().default(false),
  status: z.enum(['active', 'inactive']).default('active'),
});

export type CreateFulfillmentLocationInput = z.infer<typeof CreateFulfillmentLocationSchema>;

export const UpdateFulfillmentLocationSchema = z.object({
  name: z.string().min(1).optional(),
  formattedAddress: z.string().min(1).optional(),
  location: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }).optional(),
  provider: z.string().optional(),
  providerReference: z.string().optional(),
  isDefault: z.boolean().optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export type UpdateFulfillmentLocationInput = z.infer<typeof UpdateFulfillmentLocationSchema>;