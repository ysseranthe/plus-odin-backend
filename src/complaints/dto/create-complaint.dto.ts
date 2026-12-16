import { IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateComplaintDto {
  @IsUUID()
  gathering_id: string;

  @IsUUID()
  target_user_id: string;

  @IsString()
  reason: string;

  @IsOptional()
  @IsString()
  comment?: string;
}