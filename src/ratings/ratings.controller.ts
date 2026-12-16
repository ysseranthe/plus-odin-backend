import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/auth.decorators';
import type { SafeUser } from '../auth/auth.decorators';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateRatingDto } from './dto/create-rating.dto';
import { RatingsService } from './ratings.service';

@Controller('ratings')
export class RatingsController {
  constructor(private readonly ratingsService: RatingsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(
    @CurrentUser() user: SafeUser,
    @Body() dto: CreateRatingDto,
  ) {
    return this.ratingsService.create(user.id, dto);
  }

  @Get('user/:userId')
  findByUser(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.ratingsService.findByUser(userId);
  }

  @Get('gathering/:gatheringId')
  findByGathering(@Param('gatheringId', ParseUUIDPipe) gatheringId: string) {
    return this.ratingsService.findByGathering(gatheringId);
  }
}