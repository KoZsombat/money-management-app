import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Auth } from 'better-auth';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request } from 'express';
import { AUTH } from './auth.constants';

export type AuthenticatedUser = {
  id: string;
  email: string;
  name: string;
};

type AuthSessionResult = {
  user: AuthenticatedUser;
} | null;

export type RequestWithUser = Request & {
  authUser?: AuthenticatedUser;
};

/** Validates the Better Auth session cookie and attaches the current user. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(AUTH) private readonly auth: Auth) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();

    let session: AuthSessionResult;
    try {
      session = await this.auth.api.getSession({
        headers: fromNodeHeaders(request.headers),
      });
    } catch {
      session = null;
    }

    if (!session) {
      throw new UnauthorizedException({
        code: 'auth.invalid_session',
        message: 'Authentication required',
      });
    }

    request.authUser = {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
    };

    return true;
  }
}
