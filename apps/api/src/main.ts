import 'reflect-metadata';
import { type LoggerService } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import compression from 'compression';
import express, { type ErrorRequestHandler, type Express } from 'express';
import helmet from 'helmet';
import type { IncomingMessage } from 'node:http';
import { Logger } from 'nestjs-pino';
import { ZodValidationPipe } from 'nestjs-zod';
import { AppModule } from './app.module';
import { requestIdMiddleware } from './common/middleware/request-id.middleware';

function parseTrustProxy(value: string): boolean | number | string {
  const trustProxy = value.trim();

  if (trustProxy === 'true') {
    return true;
  }

  if (trustProxy === 'false' || trustProxy === '') {
    return false;
  }

  if (/^\d+$/.test(trustProxy)) {
    return Number(trustProxy);
  }

  return trustProxy;
}

function createBodyParserErrorHandler(logger: LoggerService): ErrorRequestHandler {
  return (error: unknown, request, response, next) => {
    const bodyError = error as {
      type?: string;
    };
    const requestId = (request as IncomingMessage & { id?: string }).id;

    if (bodyError.type === 'entity.too.large') {
      logger.warn(`[${requestId ?? 'unknown'}] request body too large`);
      response.status(413).json({
        code: 'payload_too_large',
        message: 'Request body too large',
        requestId,
      });
      return;
    }

    if (bodyError.type === 'entity.parse.failed') {
      logger.warn(`[${requestId ?? 'unknown'}] invalid JSON request body`);
      response.status(400).json({
        code: 'invalid_json',
        message: 'Request body must be valid JSON',
        requestId,
      });
      return;
    }

    if (!response.headersSent) {
      logger.error(
        `[${requestId ?? 'unknown'}] ${error instanceof Error ? error.stack : String(error)}`,
      );
      response.status(500).json({
        code: 'internal_error',
        message: 'Internal server error',
        requestId,
      });
      return;
    }

    next(error);
  };
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
    bufferLogs: true,
  });
  const config = app.get(ConfigService);
  const expressApp = app.getHttpAdapter().getInstance() as Express;

  expressApp.set(
    'trust proxy',
    parseTrustProxy(config.getOrThrow<string>('TRUST_PROXY')),
  );
  const logger = app.get(Logger);
  app.useLogger(logger);
  app.use(requestIdMiddleware);
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'none'"],
          baseUri: ["'none'"],
          frameAncestors: ["'none'"],
          formAction: ["'none'"],
          objectSrc: ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'same-site' },
      frameguard: { action: 'deny' },
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );
  app.enableCors({
    origin: config.getOrThrow<string[]>('WEB_ORIGINS'),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86_400,
  });
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(createBodyParserErrorHandler(logger));
  app.useGlobalPipes(new ZodValidationPipe());
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  await app.listen(config.getOrThrow<number>('PORT'));
}

void bootstrap();
