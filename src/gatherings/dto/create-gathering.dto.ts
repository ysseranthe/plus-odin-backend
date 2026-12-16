import { GatheringCategory } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateGatheringDto {
  @IsEnum(GatheringCategory)
  category: GatheringCategory;

  @IsString()
  @MaxLength(50)
  discipline: string;

  @IsString()
  @MaxLength(120)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsDateString()
  starts_at: string;

  @IsInt()
  @Min(1)
  @Max(22)
  capacity: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  location_text?: string;

  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'Ссылка должна начинаться с http:// или https://' },
  )
  voice_chat_url?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  required_rank?: string;
}