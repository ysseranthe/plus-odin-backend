import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(2, { message: 'Имя должно быть не короче 2 символов' })
  @MaxLength(50, { message: 'Имя слишком длинное' })
  displayName: string;

  @IsEmail({}, { message: 'Введите корректный email' })
  @MaxLength(120)
  email: string;

  @IsString()
  @MinLength(8, { message: 'Пароль должен содержать минимум 8 символов' })
  @MaxLength(64)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'Пароль должен содержать хотя бы одну букву и одну цифру',
  })
  password: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  city?: string;
}

export class LoginDto {
  @IsEmail({}, { message: 'Введите корректный email' })
  email: string;

  @IsString()
  @MinLength(1, { message: 'Введите пароль' })
  password: string;
}

export class DemoLoginDto {
  @IsIn(['host', 'player', 'admin'], { message: 'Неизвестный демо-профиль' })
  role: 'host' | 'player' | 'admin';
}