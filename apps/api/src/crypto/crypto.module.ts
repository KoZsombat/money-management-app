import { Module } from '@nestjs/common';
import { UserKeyService } from './user-key.service';

@Module({
  providers: [UserKeyService],
  exports: [UserKeyService],
})
export class CryptoModule {}
