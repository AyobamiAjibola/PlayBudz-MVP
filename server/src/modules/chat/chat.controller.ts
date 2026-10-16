import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ChatService } from './chat.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import type { FirebaseUser } from 'src/common/types/authenticated-user.type';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';

@Controller('chat')
@UseGuards(FirebaseAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('direct/conversation')
  async createDirectConversation(
    @CurrentUser() user: FirebaseUser,
    @Body() body: { recipientId: string },
  ) {
    return this.chatService.createDirectConversation(user, body.recipientId);
  }

  @Post('create-group')
  async createGroupConversation(
    @CurrentUser() user: FirebaseUser,
    @Body() body: { groupName: string },
  ) {
    return this.chatService.createGroupConversation(user, body.groupName);
  }

  @Post('create-group')
  async addUsersToGroup(
    @CurrentUser() user: FirebaseUser,
    @Body() body: { memberIds: string[]; groupId: string },
  ) {
    return this.chatService.addUsersToGroup(user, body);
  }

  @Post('create-group')
  async addUserToGroup(
    @CurrentUser() user: FirebaseUser,
    @Body() body: { groupId: string },
  ) {
    return this.chatService.addUserToGroup(user, body.groupId);
  }
}
