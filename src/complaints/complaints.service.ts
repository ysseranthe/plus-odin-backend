import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ComplaintStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateComplaintDto } from './dto/create-complaint.dto';
import { ResolveComplaintDto } from './dto/resolve-complaint.dto';

@Injectable()
export class ComplaintsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(authorId: string, dto: CreateComplaintDto) {
    if (!authorId) {
      throw new UnauthorizedException('Требуется авторизация');
    }
    if (authorId === dto.target_user_id) {
      throw new BadRequestException('Нельзя пожаловаться на самого себя');
    }

    const [gathering, targetUser] = await Promise.all([
      this.prisma.gathering.findUnique({ where: { id: dto.gathering_id } }),
      this.prisma.user.findUnique({ where: { id: dto.target_user_id } }),
    ]);

    if (!gathering) throw new NotFoundException('Сбор не найден');
    if (!targetUser) throw new NotFoundException('Пользователь не найден');

    return this.prisma.$transaction(async (tx) => {
      const complaint = await tx.complaint.create({
        data: {
          gatheringId: dto.gathering_id,
          authorId,
          targetUserId: dto.target_user_id,
          reason: dto.reason,
          comment: dto.comment?.trim() || null,
          status: ComplaintStatus.pending,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: authorId,
          action: 'complaint_created',
          entityType: 'complaint',
          entityId: complaint.id,
          detailsJson: {
            reason: complaint.reason,
            gathering_id: complaint.gatheringId,
            target_user_id: complaint.targetUserId,
          },
        },
      });

      return complaint;
    });
  }

  async findAll(status?: ComplaintStatus) {
    return this.prisma.complaint.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      include: {
        author: { select: { id: true, displayName: true, email: true } },
        targetUser: {
          select: {
            id: true,
            displayName: true,
            email: true,
            reliabilityIndex: true,
            isBlocked: true,
            role: true,
          },
        },
        gathering: {
          select: {
            id: true,
            title: true,
            discipline: true,
            startsAt: true,
            status: true,
          },
        },
      },
    });
  }

  async findOne(id: string) {
    const complaint = await this.prisma.complaint.findUnique({
      where: { id },
      include: {
        author: {
          select: {
            id: true,
            displayName: true,
            email: true,
            reliabilityIndex: true,
            role: true,
          },
        },
        targetUser: {
          select: {
            id: true,
            displayName: true,
            email: true,
            city: true,
            reliabilityIndex: true,
            role: true,
            isBlocked: true,
            createdAt: true,
          },
        },
        moderator: {
          select: {
            id: true,
            displayName: true,
            email: true,
          },
        },
        gathering: {
          select: {
            id: true,
            title: true,
            category: true,
            discipline: true,
            startsAt: true,
            locationText: true,
            status: true,
          },
        },
      },
    });

    if (!complaint) {
      throw new NotFoundException('Жалоба не найдена');
    }

    const [targetComplaints, auditLogs] = await Promise.all([
      this.prisma.complaint.findMany({
        where: { targetUserId: complaint.targetUserId },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          reason: true,
          status: true,
          createdAt: true,
          gathering: { select: { title: true } },
        },
      }),
      this.prisma.auditLog.findMany({
        where: {
          OR: [
            { entityType: 'complaint', entityId: complaint.id },
            { entityType: 'user', entityId: complaint.targetUserId },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: {
          actor: {
            select: {
              id: true,
              displayName: true,
              role: true,
            },
          },
        },
      }),
    ]);

    return {
      ...complaint,
      targetStats: {
        totalComplaints: targetComplaints.length,
        resolvedComplaints: targetComplaints.filter(
          (c) => c.status === ComplaintStatus.resolved,
        ).length,
        pendingComplaints: targetComplaints.filter(
          (c) => c.status === ComplaintStatus.pending,
        ).length,
        otherComplaints: targetComplaints.filter((c) => c.id !== complaint.id).slice(0, 5),
      },
      auditLogs,
    };
  }

  async resolve(id: string, moderatorId: string, dto: ResolveComplaintDto) {
    if (!moderatorId) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    return this.prisma.$transaction(async (tx) => {
      const [complaint, moderator] = await Promise.all([
        tx.complaint.findUnique({
          where: { id },
          include: { targetUser: true },
        }),
        tx.user.findUnique({ where: { id: moderatorId } }),
      ]);

      if (!complaint) throw new NotFoundException('Жалоба не найдена');
      if (!moderator) throw new NotFoundException('Модератор не найден');
      if (complaint.status !== ComplaintStatus.pending) {
        throw new ConflictException('Жалоба уже рассмотрена');
      }

      const shouldBlock = dto.status === ComplaintStatus.resolved && Boolean(dto.block_user);
      const penaltyPoints =
        dto.status === ComplaintStatus.resolved ? (dto.penalty_points ?? 0) : 0;

      if (shouldBlock && complaint.targetUser.role === UserRole.admin) {
        throw new BadRequestException('Нельзя заблокировать аккаунт администратора');
      }

      const updated = await tx.complaint.update({
        where: { id },
        data: {
          status: dto.status,
          moderatorId,
          resolvedAt: new Date(),
        },
      });

      let newReliabilityIndex = complaint.targetUser.reliabilityIndex;

      if (dto.status === ComplaintStatus.resolved && (penaltyPoints > 0 || shouldBlock)) {
        newReliabilityIndex = Math.max(0, complaint.targetUser.reliabilityIndex - penaltyPoints);

        await tx.user.update({
          where: { id: complaint.targetUserId },
          data: {
            reliabilityIndex: newReliabilityIndex,
            ...(shouldBlock ? { isBlocked: true } : {}),
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: moderatorId,
          action: `complaint_${dto.status}`,
          entityType: 'complaint',
          entityId: id,
          detailsJson: {
            reason: complaint.reason,
            target_user_id: complaint.targetUserId,
            resolution_note: dto.resolution_note?.trim() || null,
            penalty_points: penaltyPoints,
            new_reliability_index: newReliabilityIndex,
            blocked_user: shouldBlock,
          },
        },
      });

      if (shouldBlock) {
        await tx.auditLog.create({
          data: {
            actorId: moderatorId,
            action: 'user_blocked',
            entityType: 'user',
            entityId: complaint.targetUserId,
            detailsJson: {
              complaint_id: id,
              reason: complaint.reason,
              resolution_note: dto.resolution_note?.trim() || null,
            },
          },
        });
      }

      return updated;
    });
  }
}