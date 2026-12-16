import { ComplaintStatus } from '@prisma/client';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ResolveComplaintDto {
  @IsIn([ComplaintStatus.resolved, ComplaintStatus.rejected])
  status: ComplaintStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  resolution_note?: string;

  @IsOptional()
  @IsBoolean()
  block_user?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(50)
  penalty_points?: number;
}