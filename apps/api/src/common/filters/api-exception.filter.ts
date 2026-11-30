import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  type ExceptionFilter,
  type LoggerService,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { ZodValidationException } from 'nestjs-zod';
import type { Request, Response } from 'express';

type ErrorPayload = {
  status: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
};

type AuthApiError = {
  statusCode: number;
  body?: {
    code?: unknown;
    message?: unknown;
  };
};

const AUTH_ERROR_CODES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'auth.invalid_credentials',
  INVALID_PASSWORD: 'auth.invalid_credentials',
  USER_ALREADY_EXISTS: 'auth.email_taken',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'auth.email_taken',
  PASSWORD_TOO_SHORT: 'auth.weak_password',
  PASSWORD_TOO_LONG: 'auth.weak_password',
  SESSION_EXPIRED: 'auth.session_expired',
  INVALID_SESSION_TOKEN: 'auth.invalid_session',
  TOO_MANY_REQUESTS: 'auth.rate_limited',
};

const STATUS_CODES: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'bad_request',
  [HttpStatus.UNAUTHORIZED]: 'unauthorized',
  [HttpStatus.FORBIDDEN]: 'forbidden',
  [HttpStatus.NOT_FOUND]: 'not_found',
  [HttpStatus.METHOD_NOT_ALLOWED]: 'method_not_allowed',
  [HttpStatus.CONFLICT]: 'conflict',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'payload_too_large',
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: 'unsupported_media_type',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'unprocessable_entity',
  [HttpStatus.TOO_MANY_REQUESTS]: 'rate_limited',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'internal_error',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'service_unavailable',
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: LoggerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request & { id?: string }>();
    const response = http.getResponse<Response>();
    const payload = this.toPayload(exception);

    if (payload.status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `[${request.id ?? 'unknown'}] ${exception instanceof Error ? exception.stack : String(exception)}`,
      );
    }

    response.status(payload.status).json({
      code: payload.code,
      message: payload.message,
      ...(payload.fieldErrors ? { fieldErrors: payload.fieldErrors } : {}),
      requestId: request.id,
    });
  }

  private toPayload(exception: unknown): ErrorPayload {
    if (exception instanceof ZodValidationException) {
      return {
        status: HttpStatus.BAD_REQUEST,
        code: 'validation_failed',
        message: 'Validation failed',
        fieldErrors: this.zodFieldErrors(exception),
      };
    }

    if (exception instanceof ThrottlerException) {
      return {
        status: HttpStatus.TOO_MANY_REQUESTS,
        code: 'rate_limited',
        message: 'Too many requests',
      };
    }

    if (this.isAuthApiError(exception)) {
      const status = exception.statusCode;
      const code =
        typeof exception.body?.code === 'string'
          ? AUTH_ERROR_CODES[exception.body.code] ?? exception.body.code
          : STATUS_CODES[status] ?? `http_${status}`;
      const message =
        typeof exception.body?.message === 'string'
          ? exception.body.message
          : 'Authentication failed';

      return {
        status,
        code,
        message: status >= 500 ? 'Internal server error' : message,
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const detail = exception.getResponse();
      const body =
        detail && typeof detail === 'object'
          ? (detail as Record<string, unknown>)
          : undefined;
      const code =
        typeof body?.code === 'string'
          ? body.code
          : STATUS_CODES[status] ?? `http_${status}`;
      const rawMessage =
        typeof body?.message === 'string' ? body.message : exception.message;
      const message =
        status >= 500 && !body?.code
          ? 'Internal server error'
          : status === HttpStatus.NOT_FOUND
            ? 'Not found'
            : rawMessage;

      return { status, code, message };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'internal_error',
      message: 'Internal server error',
    };
  }

  private zodFieldErrors(exception: ZodValidationException): Record<string, string> {
    const error = exception.getZodError() as {
      issues?: ReadonlyArray<{
        path?: ReadonlyArray<string | number>;
        message: string;
      }>;
    };

    const fieldErrors: Record<string, string> = {};
    for (const issue of error.issues ?? []) {
      const path = issue.path?.join('.') || '_root';
      fieldErrors[path] ??= issue.message;
    }

    return fieldErrors;
  }

  private isAuthApiError(exception: unknown): exception is AuthApiError {
    if (typeof exception !== 'object' || exception === null) {
      return false;
    }

    const candidate = exception as Partial<AuthApiError>;
    return (
      typeof candidate.statusCode === 'number' &&
      (candidate.body === undefined || typeof candidate.body === 'object')
    );
  }
}
