import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { CryptoModule } from '../crypto/crypto.module';
import { UserKeyService } from '../crypto/user-key.service';
import { createMailer, type Mailer } from '../mail/mailer';
import { AUTH, AUTH_BASE_PATH } from './auth.constants';
import { AuthController } from './auth.controller';
import { AuthThrottlerGuard } from './auth-throttler.guard';
import { SessionGuard } from './session.guard';
import type { Database } from '../db/db.module';
import { DB } from '../db/db.module';
import * as schema from '../db/schema';

@Module({
  imports: [CryptoModule],
  controllers: [AuthController],
  providers: [
    AuthThrottlerGuard,
    SessionGuard,
    {
      provide: AUTH,
      inject: [DB, ConfigService, UserKeyService],
      useFactory: (
        db: Database,
        config: ConfigService,
        userKeys: UserKeyService,
      ) => {
        const nodeEnv = config.getOrThrow<string>('NODE_ENV');
        const baseURL = config.getOrThrow<string>('BETTER_AUTH_URL');
        const trustedProxies = config.getOrThrow<string[]>('TRUSTED_PROXY_IPS');
        const smtpConfigured =
          Boolean(config.get<string>('SMTP_HOST')?.trim()) &&
          Boolean(config.get<string>('SMTP_USER')?.trim()) &&
          Boolean(config.get<string>('SMTP_PASSWORD')) &&
          Boolean(config.get<string>('SMTP_FROM')?.trim());
        const mailer: Mailer | null = smtpConfigured
          ? createMailer({
              host: config.getOrThrow<string>('SMTP_HOST').trim(),
              port: config.getOrThrow<number>('SMTP_PORT'),
              secure: config.getOrThrow<boolean>('SMTP_SECURE'),
              user: config.getOrThrow<string>('SMTP_USER').trim(),
              password: config.getOrThrow<string>('SMTP_PASSWORD'),
              from: config.getOrThrow<string>('SMTP_FROM').trim(),
            })
          : null;
        const emailAndPassword = {
          enabled: true,
          minPasswordLength: 8,
          maxPasswordLength: 128,
          ...(mailer
            ? {
                requireEmailVerification: true,
                revokeSessionsOnPasswordReset: true,
                sendResetPassword: async ({
                  user,
                  url,
                }: {
                  user: { email: string; name: string };
                  url: string;
                }) => {
                  await mailer.sendResetPassword(
                    { email: user.email, name: user.name },
                    url,
                  );
                },
              }
            : {}),
        };
        const emailVerification = mailer
          ? {
              sendOnSignUp: true,
              autoSignInAfterVerification: true,
              sendVerificationEmail: async ({
                user,
                url,
              }: {
                user: { email: string; name: string };
                url: string;
              }) => {
                await mailer.sendVerificationEmail(
                  { email: user.email, name: user.name },
                  url,
                );
              },
            }
          : undefined;

        return betterAuth({
          baseURL,
          basePath: AUTH_BASE_PATH,
          secret: config.getOrThrow<string>('BETTER_AUTH_SECRET'),
          trustedOrigins: config.getOrThrow<string[]>('WEB_ORIGINS'),
          database: drizzleAdapter(db, {
            provider: 'pg',
            schema,
          }),
          emailAndPassword,
          ...(emailVerification ? { emailVerification } : {}),
          databaseHooks: {
            user: {
              create: {
                after: async (createdUser) => {
                  await userKeys.getOrCreateKey(createdUser.id);
                },
              },
            },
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
  exports: [AUTH, SessionGuard],
})
export class AuthModule {}
