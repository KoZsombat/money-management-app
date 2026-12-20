import { config } from 'dotenv';
import { resolve } from 'node:path';
import { z } from 'zod';

// One env file lives at the repository root. When npm runs this workspace the
// cwd is apps/api, so try both the root and the workspace directory.
config({
  path: [
    resolve(process.cwd(), '.env'),
    resolve(process.cwd(), '../../.env'),
  ],
});

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url().default('http://localhost:3000'),
  WEB_ORIGIN: z.url().default('http://localhost:5173'),
  GOCARDLESS_SECRET_ID: z.string().optional(),
  GOCARDLESS_SECRET_KEY: z.string().optional(),
  GOCARDLESS_API_BASE: z
    .string()
    .optional()
    .default('https://bankaccountdata.gocardless.com/api/v2'),
});

export const env = envSchema.parse(process.env);
