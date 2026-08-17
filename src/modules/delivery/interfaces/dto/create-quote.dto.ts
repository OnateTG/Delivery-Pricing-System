import { z } from 'zod';

export const CreateQuoteSchema = z.object({
  fulfillmentLocationId: z.string().uuid(),
  destination: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  destinationFormattedAddress: z.string().min(1),
});

export type CreateQuoteInput = z.infer<typeof CreateQuoteSchema>;