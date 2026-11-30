import {
  Controller,
  Get,
  Header,
  Inject,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { sql } from 'drizzle-orm';
import { healthSchema, type Health } from '@mm/shared';
import { DB, type Database } from '../db/db.module';

@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Get('live')
  @Header('Cache-Control', 'no-store')
  live(): Health {
    return healthSchema.parse({ status: 'ok' });
  }

  @Get('ready')
  @Header('Cache-Control', 'no-store')
  async ready(): Promise<Health> {
    try {
      await this.db.execute(sql`select 1`);
    } catch {
      throw new ServiceUnavailableException({
        code: 'health.database_unavailable',
        message: 'Database is not ready',
      });
    }

    return healthSchema.parse({ status: 'ok' });
  }
}
