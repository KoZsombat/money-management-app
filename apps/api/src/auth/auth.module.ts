import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { AUTH, AUTH_BASE_PATH } from './auth.constants';
import { AuthController } from './auth.controller';
import { AuthThrottlerGuard } from './auth-throttler.guard';
import type { Database } from '../db/db.module';
import { DB } from '../db/db.module';
import * as schema from '../db/schema';

@Module({
  controllers: [AuthController],
  providers: [
    AuthThrottlerGuard,
    {
      provide: AUTH,
      inject: [DB, ConfigService],
      useFactory: (db: Database, config: ConfigService) => {
        const nodeEnv = config.getOrThrow<string>('NODE_ENV');
        const baseURL = config.getOrThrow<string>('BETTER_AUTH_URL');
        const trustedProxies = config.getOrThrow<string[]>('TRUSTED_PROXY_IPS');

        return betterAuth({
          baseURL,
          basePath: AUTH_BASE_PATH,
          secret: config.getOrThrow<string>('BETTER_AUTH_SECRET'),
          trustedOrigins: config.getOrThrow<string[]>('WEB_ORIGINS'),
          database: drizzleAdapter(db, {
            provider: 'pg',
            schema,
          }),
          emailAndPassword: {
            enabled: true,
            minPasswordLength: 8,
            maxPasswordLength: 128,
          },
          rateLimit: {
            enabled: true,
            window: 60,
            max: 100,
            customRules: {
              '/sign-in/email': { window: 60, max: 10 },
              '/sign-up/email': { window: 60, max: 10 },
              '/request-password-reset': { window: 60, max: 10 },
              '/forget-password': { window: 60, max: 10 },
              '/send-verification-email': { window: 60, max: 10 },
              '/sign-in/magic-link': { window: 60, max: 10 },
            },
          },
          advanced: {
            ipAddress: {
              ipAddressHeaders: ['x-forwarded-for'],
              ...(trustedProxies.length > 0 ? { trustedProxies } : {}),
            },
            ...(nodeEnv === 'production' && baseURL.startsWith('https://')
              ? { useSecureCookies: true }
              : {}),
          },
          onAPIError: {
            throw: true,
          },
          logger: {
            disabled: true,
          },
        });
      },
    },
  ],
  exports: [AUTH],
})
export class AuthModule {}
