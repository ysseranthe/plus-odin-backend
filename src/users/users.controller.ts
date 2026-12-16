import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { SafeUser } from '../auth/auth.decorators';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { BlockUserDto } from './dto/block-user.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('search')
  @UseGuards(JwtAuthGuard)
  search(@CurrentUser() user: SafeUser, @Query('q') q?: string) {
    return this.usersService.searchUsers(q, user.id);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin)
  findAll(
    @Query('q') q?: string,
    @Query('role') role?: UserRole,
    @Query('blocked') blocked?: string,
  ) {
    return this.usersService.findAll({ q, role, blocked });
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.findOne(id);
  }

  @Patch(':id/block')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.admin)
  setBlocked(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() moderator: SafeUser,
    @Body() dto: BlockUserDto,
  ) {
    return this.usersService.setBlocked(id, moderator.id, dto);
  }
}