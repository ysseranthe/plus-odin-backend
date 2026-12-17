import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { GatheringCategory, GatheringStatus } from '@prisma/client';
import { CurrentUser } from '../auth/auth.decorators';
import type { SafeUser } from '../auth/auth.decorators';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { MembershipsService } from '../memberships/memberships.service';
import { CreateGatheringDto } from './dto/create-gathering.dto';
import { GatheringsService } from './gatherings.service';

@Controller('gatherings')
export class GatheringsController {
  constructor(
    private readonly gatheringsService: GatheringsService,
    private readonly membershipsService: MembershipsService,
  ) {}

  @Get()
  findAll(
    @Query('category') category?: GatheringCategory,
    @Query('discipline') discipline?: string,
    @Query('rank') rank?: string,
    @Query('q') q?: string,
    @Query('city') city?: string,
    @Query('status') status?: GatheringStatus,
    @Query('onlyOpen') onlyOpen?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('minReliability') minReliability?: string,
    @Query('sort') sort?: 'soonest' | 'newest' | 'reliability',
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.gatheringsService.findAll({
      category,
      discipline,
      rank,
      q,
      city,
      status,
      onlyOpen: onlyOpen === 'true',
      dateFrom,
      dateTo,
      minReliability: minReliability ? Number(minReliability) : undefined,
      sort,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.gatheringsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(
    @CurrentUser() user: SafeUser,
    @Body() dto: CreateGatheringDto,
  ) {
    return this.gatheringsService.create(user.id, dto);
  }

  @Post(':id/join')
  @UseGuards(JwtAuthGuard)
  join(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: SafeUser,
  ) {
    return this.membershipsService.joinGathering(id, user.id);
  }

  @Post(':id/leave')
  @UseGuards(JwtAuthGuard)
  leave(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: SafeUser,
  ) {
    return this.membershipsService.leaveGathering(id, user.id);
  }

  @Post(':id/cancel')
  @UseGuards(JwtAuthGuard)
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: SafeUser,
  ) {
    return this.gatheringsService.cancelGathering(id, user.id);
  }
}