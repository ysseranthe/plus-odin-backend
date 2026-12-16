import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class BlockUserDto {
  @IsBoolean()
  isBlocked: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}