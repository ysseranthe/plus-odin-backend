import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

export class SendMessageDto {
  @IsUUID()
  recipientId!: string;

  @IsString()
  @IsNotEmpty({ message: 'Текст сообщения не может быть пустым' })
  @MaxLength(1000, { message: 'Сообщение не длиннее 1000 символов' })
  body!: string;
}