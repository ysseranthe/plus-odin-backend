import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SendMessageDto } from './dto/send-message.dto';

const PEER_SELECT = {
  id: true,
  displayName: true,
  avatarUrl: true,
  city: true,
  isBlocked: true,
};

@Injectable()
export class MessagesService {
  constructor(private readonly prisma: PrismaService) {}

  async getThreads(currentUserId: string) {
    const messages = await this.prisma.directMessage.findMany({
      where: {
        OR: [{ senderId: currentUserId }, { recipientId: currentUserId }],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        sender: { select: PEER_SELECT },
        recipient: { select: PEER_SELECT },
      },
    });

    const threadsMap = new Map<
      string,
      {
        peerId: string;
        peer: {
          id: string;
          displayName: string;
          avatarUrl: string | null;
          city: string | null;
          isBlocked: boolean;
        };
        lastMessage: {
          id: string;
          senderId: string;
          recipientId: string;
          body: string;
          createdAt: Date;
          readAt: Date | null;
        };
        unreadCount: number;
      }
    >();

    for (const msg of messages) {
      const isOutgoing = msg.senderId === currentUserId;
      const peer = isOutgoing ? msg.recipient : msg.sender;
      const peerId = peer.id;

      const existing = threadsMap.get(peerId);
      const isUnreadIncoming = !isOutgoing && msg.readAt === null;

      if (!existing) {
        threadsMap.set(peerId, {
          peerId,
          peer,
          lastMessage: {
            id: msg.id,
            senderId: msg.senderId,
            recipientId: msg.recipientId,
            body: msg.body,
            createdAt: msg.createdAt,
            readAt: msg.readAt,
          },
          unreadCount: isUnreadIncoming ? 1 : 0,
        });
      } else if (isUnreadIncoming) {
        existing.unreadCount += 1;
      }
    }

    const items = Array.from(threadsMap.values());
    const unreadTotal = items.reduce((acc, item) => acc + item.unreadCount, 0);

    return { items, unreadTotal };
  }

  async getConversation(currentUserId: string, peerId: string) {
    if (peerId === currentUserId) {
      throw new BadRequestException('Нельзя открыть диалог с самим собой');
    }

    const peer = await this.prisma.user.findUnique({
      where: { id: peerId },
      select: PEER_SELECT,
    });

    if (!peer) {
      throw new NotFoundException('Собеседник не найден');
    }

    await this.prisma.directMessage.updateMany({
      where: {
        senderId: peerId,
        recipientId: currentUserId,
        readAt: null,
      },
      data: {
        readAt: new Date(),
      },
    });

    const messages = await this.prisma.directMessage.findMany({
      where: {
        OR: [
          { senderId: currentUserId, recipientId: peerId },
          { senderId: peerId, recipientId: currentUserId },
        ],
      },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        senderId: true,
        recipientId: true,
        body: true,
        readAt: true,
        createdAt: true,
      },
    });

    return {
      peer,
      messages,
    };
  }

  async sendMessage(currentUserId: string, dto: SendMessageDto) {
    const recipientId = dto.recipientId.trim();
    const body = dto.body.trim();

    if (!body) {
      throw new BadRequestException('Сообщение не может быть пустым');
    }

    if (recipientId === currentUserId) {
      throw new BadRequestException('Нельзя отправить сообщение самому себе');
    }

    const recipient = await this.prisma.user.findUnique({
      where: { id: recipientId },
      select: PEER_SELECT,
    });

    if (!recipient) {
      throw new NotFoundException('Получатель не найден');
    }

    if (recipient.isBlocked) {
      throw new BadRequestException('Получатель заблокирован');
    }

    const created = await this.prisma.directMessage.create({
      data: {
        senderId: currentUserId,
        recipientId,
        body,
      },
      select: {
        id: true,
        senderId: true,
        recipientId: true,
        body: true,
        readAt: true,
        createdAt: true,
      },
    });

    return {
      ...created,
      peer: recipient,
    };
  }
}