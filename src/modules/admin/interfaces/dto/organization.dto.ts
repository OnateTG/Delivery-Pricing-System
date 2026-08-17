import { z } from 'zod';

export const CreateOrganizationSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
});

export type CreateOrganizationInput = z.infer<typeof CreateOrganizationSchema>;

export const UpdateOrganizationSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  status: z.enum(['active', 'suspended']).optional(),
});

export type UpdateOrganizationInput = z.infer<typeof UpdateOrganizationSchema>;