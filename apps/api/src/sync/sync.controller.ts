import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  syncPullQuerySchema,
  syncPushRequestSchema,
  type SyncPullResponse,
  type SyncPushResponse,
} from '@mm/shared';
import { CurrentUser } from '../auth/current-user.decorator';
import { SessionGuard, type AuthenticatedUser } from '../auth/session.guard';
import { parseOrThrow } from '../common/validation';
import { SyncService } from './sync.service';

@Controller('sync')
@UseGuards(SessionGuard)
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Post('pull')
  @HttpCode(HttpStatus.OK)
  pull(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<SyncPullResponse> {
    const input = parseOrThrow(syncPullQuerySchema, body);
    return this.syncService.pull(currentUser.id, input);
  }

  @Post('push')
  @HttpCode(HttpStatus.OK)
  push(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<SyncPushResponse> {
    const input = parseOrThrow(syncPushRequestSchema, body);
    return this.syncService.push(currentUser.id, input);
  }
}
