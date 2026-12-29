import { z } from 'zod';
import { isoDateTimeSchema } from './records.js';

export const authUserSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  email: z.email(),
  emailVerified: z.boolean(),
  image: z.string().nullable(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});

export const authSessionSchema = z.object({
  id: z.string().min(1),
  token: z.string().min(1),
  userId: z.string().min(1),
  expiresAt: isoDateTimeSchema,
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});

export const authAccountSchema = z.object({
  id: z.string().min(1),
  accountId: z.string().min(1),
  providerId: z.string().min(1),
  userId: z.string().min(1),
  accessToken: z.string().nullable(),
  refreshToken: z.string().nullable(),
  idToken: z.string().nullable(),
  accessTokenExpiresAt: isoDateTimeSchema.nullable(),
  refreshTokenExpiresAt: isoDateTimeSchema.nullable(),
  scope: z.string().nullable(),
  password: z.string().nullable(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});

export const authVerificationSchema = z.object({
  id: z.string().min(1),
  identifier: z.string().min(1),
  value: z.string().min(1),
  expiresAt: isoDateTimeSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
});

export const authErrorCodeSchema = z.enum([
  'auth.invalid_credentials',
  'auth.email_taken',
  'auth.weak_password',
  'auth.session_expired',
  'auth.invalid_session',
  'auth.rate_limited',
  'auth.email_not_verified',
  'auth.reset_password_disabled',
  'auth.unknown',
]);

/** Stable error keys returned by the API and translated on the client. */
export const apiErrorSchema = z.object({
  code: z.string().min(1),
  message: z.string().optional(),
  fieldErrors: z.record(z.string(), z.string()).optional(),
});

export type AuthUser = z.infer<typeof authUserSchema>;
export type AuthSession = z.infer<typeof authSessionSchema>;
export type AuthAccount = z.infer<typeof authAccountSchema>;
export type AuthVerification = z.infer<typeof authVerificationSchema>;
export type AuthErrorCode = z.infer<typeof authErrorCodeSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
