import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthenticatedUser, RequestWithUser } from './session.guard';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    if (!request.authUser) {
      throw new UnauthorizedException({
        code: 'auth.invalid_session',
        message: 'Authentication required',
      });
    }

    return request.authUser;
  },
);
