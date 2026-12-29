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
import { AUTH } from '../auth/auth.constants';
import type { AuthenticatedUser, RequestWithUser } from '../auth/session.guard';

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
  request: RequestWithUser,
  authService?: AuthService,
): Promise<void> {
  let session: { user: AuthenticatedUser } | null = null;
  if (authService) {
    try {
      session = await authService.api.getSession({
        headers: fromNodeHeaders(request.headers),
      });
    } catch {
      session = null;
    }
  }
  if (!session) {
    throw createBankHttpError(401, 'auth.invalid_session');
  }
  request.authUser = {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  };
}

@Injectable()
export class BankSessionGuard implements CanActivate {
  constructor(
    @Optional() @Inject(AUTH) private readonly authService?: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    await requireBankSession(request, this.authService);
    return true;
  }
}
