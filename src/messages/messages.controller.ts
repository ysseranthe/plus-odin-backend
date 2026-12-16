import {
  BadRequestException,
  Body,
  Controller,
  Get,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/auth.decorators';
import type { SafeUser } from '../auth/auth.decorators';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SendMessageDto } from './dto/send-message.dto';
import { MessagesService } from './messages.service';

@Controller('messages')
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get('threads')
  getThreads(@CurrentUser() user: SafeUser) {
    return this.messagesService.getThreads(user.id);
  }

  @Get()
  getConversation(
    @CurrentUser() user: SafeUser,
    @Query('peerId', new ParseUUIDPipe({ optional: true })) peerId?: string,
  ) {
    if (!peerId) {
      throw new BadRequestException('Укажите параметр peerId');
    }
    return this.messagesService.getConversation(user.id, peerId);
  }

  @Post()
  sendMessage(@CurrentUser() user: SafeUser, @Body() dto: SendMessageDto) {
    return this.messagesService.sendMessage(user.id, dto);
  }
}