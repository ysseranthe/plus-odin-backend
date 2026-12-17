import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { GatheringStatus, MembershipStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MembershipsService {
  constructor(private readonly prisma: PrismaService) {}

  async joinGathering(gatheringId: string, userId: string) {
    if (!userId) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new NotFoundException('Пользователь не найден');
      if (user.isBlocked) throw new ForbiddenException('Ваш аккаунт заблокирован');

      const lockedRows = await tx.$queryRaw<
        Array<{ id: string; host_id: string; capacity: number; status: GatheringStatus }>
      >`
        SELECT id, host_id, capacity, status
        FROM gatherings
        WHERE id = ${gatheringId}::uuid
        FOR UPDATE
      `;

      const gathering = lockedRows[0];
      if (!gathering) {
        throw new NotFoundException('Сбор не найден');
      }

      if (gathering.host_id === userId) {
        throw new ForbiddenException('Организатор уже участвует в своём сборе');
      }

      if (gathering.status !== GatheringStatus.open) {
        throw new ConflictException('К сожалению, запись в этот сбор закрыта');
      }

      const existing = await tx.membership.findUnique({
        where: { gatheringId_userId: { gatheringId, userId } },
      });
      if (existing && existing.status === MembershipStatus.joined) {
        throw new ConflictException('Вы уже участвуете в этом сборе');
      }

      const activeCount = await tx.membership.count({
        where: { gatheringId, status: MembershipStatus.joined },
      });

      const hostCount = gathering.host_id ? 1 : 0;
      const occupiedBefore = hostCount + activeCount;

      if (occupiedBefore >= gathering.capacity) {
        throw new ConflictException('К сожалению, все места уже заняты');
      }

      const membership = existing
        ? await tx.membership.update({
            where: { id: existing.id },
            data: { status: MembershipStatus.joined, joinedAt: new Date() },
          })
        : await tx.membership.create({
            data: { gatheringId, userId, status: MembershipStatus.joined },
          });

      const occupiedAfter = Math.min(gathering.capacity, occupiedBefore + 1);
      const remainingSlots = Math.max(gathering.capacity - occupiedAfter, 0);
      const newStatus = remainingSlots === 0 ? GatheringStatus.full : GatheringStatus.open;

      if (newStatus === GatheringStatus.full) {
        await tx.gathering.update({
          where: { id: gatheringId },
          data: { status: GatheringStatus.full },
        });
      }

      await tx.notification.create({
        data: {
          userId: gathering.host_id,
          type: 'member_joined',
          payloadJson: {
            gathering_id: gatheringId,
            user_id: userId,
            remaining_slots: remainingSlots,
          },
        },
      });

      return {
        membership: {
          id: membership.id,
          gathering_id: membership.gatheringId,
          user_id: membership.userId,
          status: membership.status,
          joined_at: membership.joinedAt,
        },
        remaining_slots: remainingSlots,
        gathering_status: newStatus,
      };
    });
  }

  async leaveGathering(gatheringId: string, userId: string) {
    if (!userId) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    return this.prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<
        Array<{ id: string; host_id: string; capacity: number; status: GatheringStatus }>
      >`
        SELECT id, host_id, capacity, status
        FROM gatherings
        WHERE id = ${gatheringId}::uuid
        FOR UPDATE
      `;

      const gathering = lockedRows[0];
      if (!gathering) {
        throw new NotFoundException('Сбор не найден');
      }

      const existing = await tx.membership.findUnique({
        where: { gatheringId_userId: { gatheringId, userId } },
      });

      if (!existing || existing.status !== MembershipStatus.joined) {
        throw new ConflictException('Вы не участвуете в этом сборе');
      }

      const membership = await tx.membership.update({
        where: { id: existing.id },
        data: { status: MembershipStatus.left },
      });

      const activeCount = await tx.membership.count({
        where: { gatheringId, status: MembershipStatus.joined },
      });

      const hostCount = gathering.host_id ? 1 : 0;
      const occupiedAfter = Math.min(gathering.capacity, hostCount + activeCount);
      const remainingSlots = Math.max(gathering.capacity - occupiedAfter, 0);
      const newStatus =
        gathering.status === GatheringStatus.full && remainingSlots > 0
          ? GatheringStatus.open
          : gathering.status;

      if (newStatus !== gathering.status) {
        await tx.gathering.update({
          where: { id: gatheringId },
          data: { status: newStatus },
        });
      }

      await tx.notification.create({
        data: {
          userId: gathering.host_id,
          type: 'member_left',
          payloadJson: {
            gathering_id: gatheringId,
            user_id: userId,
            remaining_slots: remainingSlots,
          },
        },
      });

      return {
        membership: {
          id: membership.id,
          gathering_id: membership.gatheringId,
          user_id: membership.userId,
          status: membership.status,
        },
        remaining_slots: remainingSlots,
        gathering_status: newStatus,
      };
    });
  }
}