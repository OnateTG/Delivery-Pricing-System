import { z } from 'zod';

export const SearchLocationsSchema = z.object({
  query: z.string().min(1),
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
  limit: z.number().int().positive().max(10).optional(),
  language: z.string().max(10).optional(),
});

export type SearchLocationsInput = z.infer<typeof SearchLocationsSchema>;