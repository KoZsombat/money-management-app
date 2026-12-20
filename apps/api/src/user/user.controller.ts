import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { SessionGuard, type AuthenticatedUser } from '../auth/session.guard';
import { UserService, type UserDataExport } from './user.service';

@Controller('user')
@UseGuards(SessionGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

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
  async remove(@CurrentUser() currentUser: AuthenticatedUser): Promise<void> {
    await this.userService.remove(currentUser.id);
  }
}
