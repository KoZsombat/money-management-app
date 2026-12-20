import { z } from 'zod';

const originSchema = z.url().transform((value) => new URL(value).origin);

const originListSchema = z
  .string()
  .min(1, 'WEB_ORIGINS must contain at least one origin')
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  )
  .pipe(
    z
      .array(originSchema)
      .min(1, 'WEB_ORIGINS must contain at least one origin'),
  );

const optionalListSchema = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  );

export const environmentSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z
      .string()
      .min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
    BACKUP_MASTER_KEY: z
      .string()
      .min(32, 'BACKUP_MASTER_KEY must be at least 32 characters'),
    BETTER_AUTH_URL: z.url().default('http://localhost:3000'),
    WEB_ORIGINS: originListSchema,
    TRUST_PROXY: z.string().default('false'),
    TRUSTED_PROXY_IPS: optionalListSchema,
    SYNC_TOMBSTONE_RETENTION_DAYS: z.coerce.number().int().min(1).default(30),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    GOCARDLESS_SECRET_ID: z.string().optional(),
    GOCARDLESS_SECRET_KEY: z.string().optional(),
    GOCARDLESS_API_BASE: z
      .url()
      .default('https://bankaccountdata.gocardless.com/api/v2'),
  })
  .superRefine((value, context) => {
    if (value.WEB_ORIGINS.includes('*')) {
      context.addIssue({
        code: 'custom',
        path: ['WEB_ORIGINS'],
        message:
          'WEB_ORIGINS cannot contain a wildcard when credentials are enabled',
      });
    }

    if (
      value.NODE_ENV === 'production' &&
      /change-me|local-dev-secret/i.test(value.BETTER_AUTH_SECRET)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['BETTER_AUTH_SECRET'],
        message:
          'BETTER_AUTH_SECRET must be replaced with a random value in production',
      });
    }

    if (
      value.NODE_ENV === 'production' &&
      /change-me|local-dev-secret/i.test(value.BACKUP_MASTER_KEY)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['BACKUP_MASTER_KEY'],
        message:
          'BACKUP_MASTER_KEY must be replaced with a random value in production',
      });
    }
  });

export type Environment = z.infer<typeof environmentSchema>;
