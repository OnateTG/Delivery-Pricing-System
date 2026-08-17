import { z } from 'zod';

export const ResolveSelectionSchema = z.object({
  providerReference: z.string().min(1),
  sessionToken: z.string().optional(),
  bias: z
    .object({
      rectangle: z
        .object({
          sw: z.object({ latitude: z.number(), longitude: z.number() }),
          ne: z.object({ latitude: z.number(), longitude: z.number() }),
        })
        .optional(),
      circle: z
        .object({
          center: z.object({ latitude: z.number(), longitude: z.number() }),
          radiusMeters: z.number().positive(),
        })
        .optional(),
      countryCodes: z.array(z.string().length(2)).optional(),
    })
    .optional(),
});

export type ResolveSelectionInput = z.infer<typeof ResolveSelectionSchema>;