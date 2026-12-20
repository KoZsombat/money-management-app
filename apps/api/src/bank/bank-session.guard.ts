import {
  Injectable,
  HttpException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { apiErrorSchema } from '@mm/shared';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request } from 'express';
import { auth } from '../auth';

export function createBankHttpError(
  status: number,
  code: string,
  fieldErrors?: Record<string, string>,
): HttpException {
  const body = apiErrorSchema.parse(
    fieldErrors ? { code, fieldErrors } : { code },
  );
  return new HttpException(body, status);
}

export async function requireBankSession(request: Request): Promise<void> {
  let authenticated = false;
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(request.headers),
    });
    authenticated = Boolean(session);
  } catch {
    authenticated = false;
  }
  if (!authenticated) {
    throw createBankHttpError(401, 'auth.invalid_session');
  }
}

@Injectable()
export class BankSessionGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    await requireBankSession(request);
    return true;
  }
}
