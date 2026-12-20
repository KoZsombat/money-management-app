import { All, Controller, Inject, Req, Res, UseGuards } from '@nestjs/common';
import { toNodeHandler } from 'better-auth/node';
import type { Request, Response } from 'express';
import { AUTH, type AuthHandler } from './auth.constants';
import { AuthThrottlerGuard } from './auth-throttler.guard';

@Controller('auth')
@UseGuards(AuthThrottlerGuard)
export class AuthController {
  private readonly handler: (
    request: Request,
    response: Response,
  ) => Promise<void>;

  constructor(@Inject(AUTH) auth: AuthHandler) {
    this.handler = toNodeHandler(auth);
  }

  @All(['', '*path'])
  async handle(
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    await this.handler(request, response);
  }
}
