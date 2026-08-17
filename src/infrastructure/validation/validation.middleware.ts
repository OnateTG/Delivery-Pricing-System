import { BadRequestException } from '@nestjs/common';
import { ZodSchema } from 'zod';

export function validateBody<T>(schema: ZodSchema<T>, data: unknown): T {
  try {
    return schema.parse(data);
  } catch {
    throw new BadRequestException('Validation failed');
  }
}
