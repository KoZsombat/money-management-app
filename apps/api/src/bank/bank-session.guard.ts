import {
  Inject,
  Injectable,
  HttpException,
  Optional,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { apiErrorSchema } from '@mm/shared';
import { fromNodeHeaders } from 'better-auth/node';
import type { Auth } from 'better-auth';
import type { Request } from 'express';
import { AUTH } from '../auth/auth.constants';

type AuthService = Pick<Auth, 'api'>;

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

export async function requireBankSession(
  request: Request,
  authService?: AuthService,
): Promise<void> {
  let authenticated = false;
  if (authService) {
    try {
      const session = await authService.api.getSession({
        headers: fromNodeHeaders(request.headers),
      });
      authenticated = Boolean(session);
    } catch {
      authenticated = false;
    }
  }
  if (!authenticated) {
    throw createBankHttpError(401, 'auth.invalid_session');
  }
}

@Injectable()
export class BankSessionGuard implements CanActivate {
  constructor(
    @Optional() @Inject(AUTH) private readonly authService?: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    await requireBankSession(request, this.authService);
    return true;
  }
}
