import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { GatheringCategory, GatheringStatus, MembershipStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGatheringDto } from './dto/create-gathering.dto';

export interface FindGatheringsQuery {
  category?: GatheringCategory;
  discipline?: string;
  rank?: string;
  q?: string;
  city?: string;
  status?: GatheringStatus;
  onlyOpen?: boolean;
  dateFrom?: string;
  dateTo?: string;
  minReliability?: number;
  sort?: 'soonest' | 'newest' | 'reliability';
  page?: number;
  limit?: number;
}

@Injectable()
export class GatheringsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: FindGatheringsQuery) {
    const page = Math.max(Number(query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(query.limit) || 12, 1), 50);

    const where: Prisma.GatheringWhereInput = {};

    if (query.category) {
      where.category = query.category;
    }

    if (query.discipline?.trim()) {
      where.discipline = { contains: query.discipline.trim(), mode: 'insensitive' };
    }

    if (query.rank?.trim()) {
      where.requiredRank = { contains: query.rank.trim(), mode: 'insensitive' };
    }

    if (query.city?.trim()) {
      where.locationText = { contains: query.city.trim(), mode: 'insensitive' };
    }

    if (query.onlyOpen) {
      where.status = GatheringStatus.open;
    } else if (query.status) {
      where.status = query.status;
    }

    const startsAtFilter: Prisma.DateTimeFilter = {};
    const isArchiveStatus =
      query.status === GatheringStatus.completed ||
      query.status === GatheringStatus.cancelled;

    if (query.dateFrom) {
      const from = new Date(query.dateFrom);
      if (!Number.isNaN(from.getTime())) startsAtFilter.gte = from;
    } else if (!isArchiveStatus) {
      startsAtFilter.gte = new Date();
    }

    if (query.dateTo) {
      const to = new Date(query.dateTo);
      if (!Number.isNaN(to.getTime())) startsAtFilter.lte = to;
    }

    if (Object.keys(startsAtFilter).length > 0) {
      where.startsAt = startsAtFilter;
    }

    if (query.minReliability && Number.isFinite(query.minReliability) && query.minReliability > 0) {
      where.host = {
        reliabilityIndex: { gte: query.minReliability },
      };
    }

    if (query.q?.trim()) {
      const search = query.q.trim();
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { discipline: { contains: search, mode: 'insensitive' } },
        { locationText: { contains: search, mode: 'insensitive' } },
        { requiredRank: { contains: search, mode: 'insensitive' } },
        { host: { displayName: { contains: search, mode: 'insensitive' } } },
      ];
    }

    let orderBy: Prisma.GatheringOrderByWithRelationInput = { startsAt: 'asc' };
    if (query.sort === 'newest') {
      orderBy = { createdAt: 'desc' };
    } else if (query.sort === 'reliability') {
      orderBy = { host: { reliabilityIndex: 'desc' } };
    }

    const [items, total] = await Promise.all([
      this.prisma.gathering.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy,
        include: {
          host: { select: { id: true, displayName: true, reliabilityIndex: true } },
          memberships: {
            where: { status: MembershipStatus.joined },
            select: {
              id: true,
              userId: true,
              status: true,
              joinedAt: true,
              user: { select: { id: true, displayName: true } },
            },
          },
          _count: { select: { memberships: { where: { status: MembershipStatus.joined } } } },
        },
      }),
      this.prisma.gathering.count({ where }),
    ]);

    return {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    };
  }

  async findOne(id: string) {
    const gathering = await this.prisma.gathering.findUnique({
      where: { id },
      include: {
        host: { select: { id: true, displayName: true, reliabilityIndex: true } },
        memberships: {
          where: { status: MembershipStatus.joined },
          include: { user: { select: { id: true, displayName: true, avatarUrl: true } } },
        },
      },
    });
    if (!gathering) throw new NotFoundException('Сбор не найден');

    const occupiedCount = Math.min(
      gathering.capacity,
      (gathering.hostId ? 1 : 0) + gathering.memberships.length,
    );

    return {
      ...gathering,
      remaining_slots: Math.max(gathering.capacity - occupiedCount, 0),
    };
  }

  async create(hostId: string, dto: CreateGatheringDto) {
    if (!hostId) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    const host = await this.prisma.user.findUnique({ where: { id: hostId } });
    if (!host) throw new NotFoundException('Организатор не найден');
    if (host.isBlocked) throw new ForbiddenException('Аккаунт заблокирован');
    if (host.reliabilityIndex < 60) {
      throw new ForbiddenException('Для создания сбора нужен индекс надёжности выше 60%');
    }

    return this.prisma.gathering.create({
      data: {
        hostId,
        category: dto.category,
        discipline: dto.discipline.trim(),
        title: dto.title.trim(),
        description: dto.description?.trim(),
        startsAt: new Date(dto.starts_at),
        capacity: dto.capacity,
        locationText: dto.location_text?.trim(),
        voiceChatUrl: dto.voice_chat_url?.trim(),
        requiredRank: dto.required_rank?.trim(),
        status: GatheringStatus.open,
      },
    });
  }

  async cancelGathering(id: string, userId: string) {
    if (!userId) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    const gathering = await this.prisma.gathering.findUnique({
      where: { id },
      include: {
        memberships: {
          where: { status: MembershipStatus.joined },
          select: { userId: true },
        },
      },
    });

    if (!gathering) {
      throw new NotFoundException('Сбор не найден');
    }

    if (gathering.hostId !== userId) {
      throw new ForbiddenException('Отменить сбор может только организатор');
    }

    if (gathering.status === GatheringStatus.cancelled) {
      throw new BadRequestException('Сбор уже отменён');
    }

    if (gathering.status === GatheringStatus.completed) {
      throw new BadRequestException('Нельзя отменить завершённый сбор');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const nextGathering = await tx.gathering.update({
        where: { id },
        data: { status: GatheringStatus.cancelled },
        include: {
          host: { select: { id: true, displayName: true, reliabilityIndex: true } },
          memberships: {
            where: { status: MembershipStatus.joined },
            include: { user: { select: { id: true, displayName: true, avatarUrl: true } } },
          },
        },
      });

      const recipientIds = gathering.memberships
        .map((m) => m.userId)
        .filter((uid) => uid && uid !== userId);

      if (recipientIds.length > 0) {
        await tx.notification.createMany({
          data: recipientIds.map((recipientId) => ({
            userId: recipientId,
            type: 'gathering_cancelled',
            payloadJson: {
              title: 'Сбор отменён',
              text: `Организатор отменил сбор «${gathering.title}»`,
              category: gathering.category,
              gatheringId: gathering.id,
              href: `/gatherings/${gathering.id}`,
            },
          })),
        });
      }

      return nextGathering;
    });

    const occupiedCount = Math.min(
      updated.capacity,
      (updated.hostId ? 1 : 0) + updated.memberships.length,
    );

    return {
      ...updated,
      remaining_slots: Math.max(updated.capacity - occupiedCount, 0),
    };
  }
}