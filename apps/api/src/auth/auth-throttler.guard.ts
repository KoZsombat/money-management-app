import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import {
  InjectThrottlerStorage,
  normalizeIp,
  ThrottlerException,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import { createHash } from 'node:crypto';
import type { Request, Response } from 'express';
import { AUTH_BASE_PATH } from './auth.constants';

const AUTH_WINDOW_MS = 60_000;
const AUTH_IP_LIMIT = 10;
const AUTH_EMAIL_LIMIT = 5;
const SENSITIVE_AUTH_PATH =
  /^\/(sign-in|sign-up|forget-password|request-password-reset|reset-password|send-verification-email)(\/|$)/;

type AuthRequest = Request & {
  body?: {
    email?: unknown;
  };
};

@Injectable()
export class AuthThrottlerGuard implements CanActivate {
  constructor(
    @InjectThrottlerStorage() private readonly storage: ThrottlerStorage,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<AuthRequest>();
    const response = http.getResponse<Response>();
    const authPath = request.path.startsWith(AUTH_BASE_PATH)
      ? request.path.slice(AUTH_BASE_PATH.length) || '/'
      : request.path;

    if (!SENSITIVE_AUTH_PATH.test(authPath)) {
      return true;
    }

    await this.consume(
      'ip',
      normalizeIp(request.ip ?? '', 64) || 'unknown',
      AUTH_IP_LIMIT,
      response,
    );

    const email = this.email(request);
    if (email) {
      await this.consume('email', email, AUTH_EMAIL_LIMIT, response);
    }

    return true;
  }

  private async consume(
    scope: 'ip' | 'email',
    value: string,
    limit: number,
    response: Response,
  ): Promise<void> {
    const key = `auth:${scope}:${createHash('sha256').update(value).digest('hex')}`;
    const record = await this.storage.increment(
      key,
      AUTH_WINDOW_MS,
      limit,
      AUTH_WINDOW_MS,
      `auth-${scope}`,
    );

    const suffix = scope === 'ip' ? 'Auth-Ip' : 'Auth-Email';
    if (record.isBlocked) {
      response.setHeader('Retry-After', record.timeToBlockExpire);
      throw new ThrottlerException('Too many authentication attempts');
    }

    response.setHeader(`X-RateLimit-Limit-${suffix}`, limit);
    response.setHeader(
      `X-RateLimit-Remaining-${suffix}`,
      Math.max(0, limit - record.totalHits),
    );
    response.setHeader(`X-RateLimit-Reset-${suffix}`, record.timeToExpire);
  }

  private email(request: AuthRequest): string | undefined {
    const email = request.body?.email;
    if (typeof email !== 'string') {
      return undefined;
    }

    const normalized = email.trim().toLowerCase();
    if (normalized.length < 3 || normalized.length > 320) {
      return undefined;
    }

    return normalized;
  }
}
