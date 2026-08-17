import { z } from 'zod';

export const CreateMerchantSchema = z.object({
  name: z.string().min(1),
  defaultCountryCode: z.string().length(2),
  defaultCurrency: z.string().length(3),
  distanceUnit: z.enum(['meters', 'kilometers']).default('meters'),
  geographicBias: z.string().optional(),
  organizationId: z.string().uuid().optional(),
});

export type CreateMerchantInput = z.infer<typeof CreateMerchantSchema>;

export const UpdateMerchantSchema = z.object({
  name: z.string().min(1).optional(),
  defaultCountryCode: z.string().length(2).optional(),
  defaultCurrency: z.string().length(3).optional(),
  distanceUnit: z.enum(['meters', 'kilometers']).optional(),
  geographicBias: z.string().optional(),
  status: z.enum(['active', 'suspended']).optional(),
  organizationId: z.string().uuid().optional(),
});

export type UpdateMerchantInput = z.infer<typeof UpdateMerchantSchema>;