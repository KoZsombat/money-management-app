import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { SessionGuard, type AuthenticatedUser } from '../auth/session.guard';
import { BackupService, type BackupSummary } from './backup.service';
import type { BackupSnapshot } from './snapshot';

@Controller('backups')
@UseGuards(SessionGuard)
export class BackupController {
  constructor(private readonly backups: BackupService) {}

  @Post()
  create(
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<BackupSummary> {
    return this.backups.create(currentUser.id);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  list(
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<BackupSummary[]> {
    return this.backups.list(currentUser.id);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  read(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BackupSnapshot> {
    return this.backups.read(currentUser.id, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() currentUser: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    const deleted = await this.backups.remove(currentUser.id, id);
    if (!deleted) {
      throw new NotFoundException('Backup not found');
    }
  }
}
