import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { deleteAccountInputSchema } from '@mm/shared';
import { type Auth } from 'better-auth';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request } from 'express';
import { AUTH } from '../auth/auth.constants';
import { CurrentUser } from '../auth/current-user.decorator';
import { SessionGuard, type AuthenticatedUser } from '../auth/session.guard';
import { UserService, type UserDataExport } from './user.service';

@Controller('user')
@UseGuards(SessionGuard)
export class UserController {
  constructor(
    private readonly userService: UserService,
    @Inject(AUTH) private readonly auth: Auth,
  ) {}

  @Get('export')
  @Header('Cache-Control', 'no-store')
  @Header('Content-Disposition', 'attachment; filename="personal-data.json"')
  export(
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<UserDataExport> {
    return this.userService.export(currentUser.id);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async remove(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() body: unknown,
    @Req() request: Request,
  ): Promise<void> {
    const parsed = deleteAccountInputSchema.safeParse(body);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.length > 0 ? issue.path.join('.') : 'password';
        fieldErrors[key] = issue.message;
      }
      if (!fieldErrors.password) {
        fieldErrors.password = 'Password is required';
      }
      throw new BadRequestException({
        code: 'auth.invalid_request',
        message: 'Password confirmation required',
        fieldErrors,
      });
    }

    try {
      const verification = await this.auth.api.verifyPassword({
        body: { password: parsed.data.password },
        headers: fromNodeHeaders(request.headers),
      });
      if (!verification?.status) {
        throw new Error('Password verification failed');
      }
    } catch {
      throw new UnauthorizedException({
        code: 'auth.invalid_credentials',
        message: 'Password does not match',
      });
    }

    await this.userService.remove(currentUser.id);
  }
}
