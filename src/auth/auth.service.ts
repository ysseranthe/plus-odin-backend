import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { SafeUser } from './auth.decorators';
import { DemoLoginDto, LoginDto, RegisterDto } from './dto/auth.dto';

const DEMO_PRESETS: Record<
  DemoLoginDto['role'],
  { id: string; displayName: string; email: string; role: UserRole; city: string; reliabilityIndex: number }
> = {
  host: {
    id: 'fe0a793d-793f-4523-997f-5b7383485062',
    displayName: 'Alex Host',
    email: 'host@plusodin.ru',
    role: UserRole.host,
    city: 'Москва',
    reliabilityIndex: 100,
  },
  player: {
    id: '15c0bd71-ada4-4685-a6d8-3e4992972356',
    displayName: 'Ivan Player',
    email: 'player@plusodin.ru',
    role: UserRole.player,
    city: 'Москва',
    reliabilityIndex: 80,
  },
  admin: {
    id: 'a0000000-0000-4000-8000-000000000001',
    displayName: 'Admin Moderator',
    email: 'admin@plusodin.ru',
    role: UserRole.admin,
    city: 'Москва',
    reliabilityIndex: 100,
  },
};

const SAFE_SELECT = {
  id: true,
  displayName: true,
  email: true,
  avatarUrl: true,
  city: true,
  reliabilityIndex: true,
  role: true,
  isBlocked: true,
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  private async issueToken(user: SafeUser) {
    const access_token = await this.jwtService.signAsync({
      sub: user.id,
      role: user.role,
    });
    return { access_token, user };
  }

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Пользователь с таким email уже зарегистрирован');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        displayName: dto.displayName.trim(),
        email,
        passwordHash,
        city: dto.city?.trim() || 'Москва',
        role: UserRole.player,
      },
      select: SAFE_SELECT,
    });

    return this.issueToken(user);
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Неверный email или пароль');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Неверный email или пароль');
    }

    if (user.isBlocked) {
      throw new ForbiddenException('Аккаунт заблокирован администратором');
    }

    const safeUser: SafeUser = {
      id: user.id,
      displayName: user.displayName,
      email: user.email,
      avatarUrl: user.avatarUrl,
      city: user.city,
      reliabilityIndex: user.reliabilityIndex,
      role: user.role,
      isBlocked: user.isBlocked,
    };

    return this.issueToken(safeUser);
  }

  async demoLogin(dto: DemoLoginDto) {
    if (process.env.ENABLE_DEMO_AUTH === 'false') {
      throw new ForbiddenException('Демо-вход отключён в текущей конфигурации');
    }

    const preset = DEMO_PRESETS[dto.role];
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ id: preset.id }, { email: preset.email }] },
    });

    if (!existing) {
      const passwordHash = await bcrypt.hash('Demo1234', 12);
      const created = await this.prisma.user.create({
        data: {
          id: preset.id,
          displayName: preset.displayName,
          email: preset.email,
          passwordHash,
          city: preset.city,
          role: preset.role,
          reliabilityIndex: preset.reliabilityIndex,
        },
        select: SAFE_SELECT,
      });
      return this.issueToken(created);
    }

    if (existing.isBlocked) {
      throw new ForbiddenException('Аккаунт заблокирован администратором');
    }

    if (!existing.email || !existing.passwordHash) {
      const passwordHash = existing.passwordHash ?? (await bcrypt.hash('Demo1234', 12));
      const updated = await this.prisma.user.update({
        where: { id: existing.id },
        data: {
          email: existing.email ?? preset.email,
          passwordHash,
        },
        select: SAFE_SELECT,
      });
      return this.issueToken(updated);
    }

    const safeUser: SafeUser = {
      id: existing.id,
      displayName: existing.displayName,
      email: existing.email,
      avatarUrl: existing.avatarUrl,
      city: existing.city,
      reliabilityIndex: existing.reliabilityIndex,
      role: existing.role,
      isBlocked: existing.isBlocked,
    };
    return this.issueToken(safeUser);
  }
}