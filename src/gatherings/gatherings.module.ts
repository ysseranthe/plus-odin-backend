import { Module } from '@nestjs/common';
import { GatheringsController } from './gatherings.controller';
import { GatheringsService } from './gatherings.service';
import { MembershipsModule } from '../memberships/memberships.module';

@Module({
  imports: [MembershipsModule],
  controllers: [GatheringsController],
  providers: [GatheringsService],
})
export class GatheringsModule {}