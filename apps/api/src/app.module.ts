import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { BankController } from './bank/bank.controller';
import { BANK_PROVIDER } from './bank/bank-provider';
import { BankSessionGuard } from './bank/bank-session.guard';
import { GoCardlessProvider } from './bank/gocardless';
import { env } from './env';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 60,
      },
    ]),
  ],
  controllers: [AppController, BankController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    BankSessionGuard,
    {
      provide: BANK_PROVIDER,
      useFactory: () =>
        new GoCardlessProvider({
          secretId: env.GOCARDLESS_SECRET_ID,
          secretKey: env.GOCARDLESS_SECRET_KEY,
          baseUrl: env.GOCARDLESS_API_BASE,
        }),
    },
  ],
})
export class AppModule {}
