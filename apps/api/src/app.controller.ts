import { Controller, Get } from '@nestjs/common';
import { healthSchema, type Health } from '@mm/shared';

@Controller('health')
export class AppController {
  @Get()
  health(): Health {
    return healthSchema.parse({ status: 'ok' });
  }
}
