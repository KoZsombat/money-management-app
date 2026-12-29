import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Logger, LoggerModule } from 'nestjs-pino';
import { AuthModule } from './auth/auth.module';
import { BankController } from './bank/bank.controller';
import { BANK_PROVIDER } from './bank/bank-provider';
import {
  BANK_REQUISITION_STORE,
  BankRequisitionService,
} from './bank/bank-requisition.service';
import { BankSessionGuard } from './bank/bank-session.guard';
import { GoCardlessProvider } from './bank/gocardless';
import { BackupModule } from './backup/backup.module';
import { ApiExceptionFilter } from './common/filters/api-exception.filter';
import { ConfigModule } from './config/config.module';
import { DbModule } from './db/db.module';
import { HealthModule } from './health/health.module';
import { SyncModule } from './sync/sync.module';
import { UserModule } from './user/user.module';

@Module({
  imports: [
    ConfigModule,
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.getOrThrow<string>('LOG_LEVEL'),
          base: { service: 'api' },
          serializers: {
            req: (request: IncomingMessage & { id?: string }) => ({
              id: request.id,
              method: request.method,
              url: request.url?.split('?')[0],
            }),
            res: (response: ServerResponse) => ({
              statusCode: response.statusCode,
            }),
          },
          redact: {
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              'res.headers["set-cookie"]',
              'req.body',
            ],
            censor: '[Redacted]',
          },
          genReqId: (request: IncomingMessage, response: ServerResponse) => {
            const requestId =
              (request as IncomingMessage & { id?: string }).id ?? randomUUID();
            response.setHeader('X-Request-Id', requestId);
            return requestId;
          },
          autoLogging: {
            ignore: (request) => request.url === '/api/health/live',
          },
        },
      }),
    }),
    DbModule,
    ThrottlerModule.forRoot({
      throttlers: [
        {
          name: 'default',
          ttl: 60_000,
          limit: 100,
          blockDuration: 60_000,
        },
      ],
      errorMessage: 'Too many requests',
      setHeaders: true,
    }),
    AuthModule,
    BackupModule,
    HealthModule,
    SyncModule,
    UserModule,
  ],
  controllers: [BankController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    BankSessionGuard,
    {
      provide: BANK_REQUISITION_STORE,
      useClass: BankRequisitionService,
    },
    {
      provide: BANK_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new GoCardlessProvider({
          secretId: config.get<string>('GOCARDLESS_SECRET_ID'),
          secretKey: config.get<string>('GOCARDLESS_SECRET_KEY'),
          baseUrl: config.get<string>('GOCARDLESS_API_BASE'),
        }),
    },
    {
      provide: APP_FILTER,
      inject: [Logger],
      useFactory: (logger: Logger) => new ApiExceptionFilter(logger),
    },
  ],
})
export class AppModule {}
