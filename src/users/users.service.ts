import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BlockUserDto } from './dto/block-user.dto';

const PUBLIC_USER_SELECT = {
  id: true,
  displayName: true,
  avatarUrl: true,
  city: true,
  reliabilityIndex: true,
  role: true,
  isBlocked: true,
  createdAt: true,
};

const ADMIN_USER_SELECT = {
  ...PUBLIC_USER_SELECT,
  email: true,
};

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async searchUsers(q: string | undefined, currentUserId?: string) {
    const query = q?.trim() ?? '';
    if (query.length < 1) {
      return [];
    }

    return this.prisma.user.findMany({
      where: {
        isBlocked: false,
        ...(currentUserId ? { id: { not: currentUserId } } : {}),
        OR: [
          { displayName: { contains: query, mode: 'insensitive' } },
          { city: { contains: query, mode: 'insensitive' } },
        ],
      },
      select: PUBLIC_USER_SELECT,
      orderBy: { displayName: 'asc' },
      take: 10,
    });
  }

  async findAll(params: { q?: string; role?: UserRole; blocked?: string }) {
    const query = params.q?.trim();
    const where: Prisma.UserWhereInput = {};

    if (params.role && Object.values(UserRole).includes(params.role)) {
      where.role = params.role;
    }
    if (params.blocked === 'true') {
      where.isBlocked = true;
    } else if (params.blocked === 'false') {
      where.isBlocked = false;
    }
    if (query) {
      where.OR = [
        { displayName: { contains: query, mode: 'insensitive' } },
        { email: { contains: query, mode: 'insensitive' } },
      ];
    }

    return this.prisma.user.findMany({
      where,
      select: ADMIN_USER_SELECT,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: PUBLIC_USER_SELECT,
    });
    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }
    return user;
  }

  async setBlocked(id: string, moderatorId: string, dto: BlockUserDto) {
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id } });
      if (!target) {
        throw new NotFoundException('Пользователь не найден');
      }
      if (dto.isBlocked && target.role === UserRole.admin) {
        throw new BadRequestException('Нельзя заблокировать аккаунт администратора');
      }

      const updated = await tx.user.update({
        where: { id },
        data: { isBlocked: dto.isBlocked },
        select: ADMIN_USER_SELECT,
      });

      await tx.auditLog.create({
        data: {
          actorId: moderatorId,
          action: dto.isBlocked ? 'user_blocked' : 'user_unblocked',
          entityType: 'user',
          entityId: updated.id,
          detailsJson: {
            isBlocked: dto.isBlocked,
            reason: dto.reason?.trim() || null,
          },
        },
      });

      return updated;
    });
  }
}