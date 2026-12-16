import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(params: { q?: string; action?: string }) {
    const query = params.q?.trim();
    const where: Prisma.AuditLogWhereInput = {};

    if (params.action?.trim()) {
      where.action = params.action.trim();
    }
    if (query) {
      where.OR = [
        { action: { contains: query, mode: 'insensitive' } },
        { entityType: { contains: query, mode: 'insensitive' } },
        { actor: { displayName: { contains: query, mode: 'insensitive' } } },
      ];
    }

    return this.prisma.auditLog.findMany({
      where,
      include: {
        actor: {
          select: {
            id: true,
            displayName: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}