import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRatingDto } from './dto/create-rating.dto';

@Injectable()
export class RatingsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(authorId: string, dto: CreateRatingDto) {
    if (!authorId) {
      throw new UnauthorizedException('Не передан заголовок x-user-id');
    }
    if (authorId === dto.target_user_id) {
      throw new BadRequestException('Нельзя оценить самого себя');
    }

    const [gathering, targetUser] = await Promise.all([
      this.prisma.gathering.findUnique({ where: { id: dto.gathering_id } }),
      this.prisma.user.findUnique({ where: { id: dto.target_user_id } }),
    ]);

    if (!gathering) throw new NotFoundException('Сбор не найден');
    if (!targetUser) throw new NotFoundException('Оцениваемый пользователь не найден');

    const existing = await this.prisma.rating.findUnique({
      where: {
        gatheringId_authorId_targetUserId: {
          gatheringId: dto.gathering_id,
          authorId,
          targetUserId: dto.target_user_id,
        },
      },
    });
    if (existing) {
      throw new ConflictException('Вы уже оценили этого участника в данном сборе');
    }

    return this.prisma.$transaction(async (tx) => {
      const rating = await tx.rating.create({
        data: {
          gatheringId: dto.gathering_id,
          authorId,
          targetUserId: dto.target_user_id,
          score: dto.score,
          comment: dto.comment,
        },
      });

      const agg = await tx.rating.aggregate({
        where: { targetUserId: dto.target_user_id },
        _avg: { score: true },
      });

      const newReliability = Math.round(((agg._avg.score ?? 5) / 5) * 1000) / 10;

      await tx.user.update({
        where: { id: dto.target_user_id },
        data: { reliabilityIndex: newReliability },
      });

      return {
        rating,
        target_reliability_index: newReliability,
      };
    });
  }

  async findByUser(userId: string) {
    return this.prisma.rating.findMany({
      where: { targetUserId: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        author: { select: { id: true, displayName: true } },
        gathering: { select: { id: true, title: true } },
      },
    });
  }

  async findByGathering(gatheringId: string) {
    return this.prisma.rating.findMany({
      where: { gatheringId },
      orderBy: { createdAt: 'desc' },
      include: {
        author: { select: { id: true, displayName: true } },
        targetUser: { select: { id: true, displayName: true } },
      },
    });
  }
}