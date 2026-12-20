import { BadRequestException } from '@nestjs/common';
import type { z } from 'zod';

/** Parses a request body with a Zod schema and returns a stable 400 envelope. */
export function parseOrThrow<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) {
    return result.data;
  }

  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const path = issue.path.map(String).join('.') || '_root';
    fieldErrors[path] ??= issue.message;
  }

  throw new BadRequestException({
    code: 'validation_failed',
    message: 'Validation failed',
    fieldErrors,
  });
}
