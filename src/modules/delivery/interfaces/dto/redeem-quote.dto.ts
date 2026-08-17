import { z } from 'zod';

export const RedeemQuoteSchema = z.object({
  redeemedBy: z.string().optional(),
});

export type RedeemQuoteInput = z.infer<typeof RedeemQuoteSchema>;