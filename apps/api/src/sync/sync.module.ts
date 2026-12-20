import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';
import { TombstoneCleanupService } from './tombstone-cleanup.service';

@Module({
  imports: [AuthModule],
  controllers: [SyncController],
  providers: [SyncService, TombstoneCleanupService],
})
export class SyncModule {}
