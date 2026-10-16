import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';
import type { AuthenticatedSocket } from './types/authenticated-socket.type';

@WebSocketGateway({
  namespace: 'chat',
  cors: {
    origin: process.env.ALLOWED_ORIGIN,
  },
})
export class ChatGateway {
  @WebSocketServer()
  server!: Server;

  constructor(private readonly chatService: ChatService) {}

  @SubscribeMessage('message:send')
  async sendMessage(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    data: {
      conversationId: string;
      content: string;
      clientMessageId: string;
    },
  ) {
    // Set by verified socket authentication middleware
    const userId = client.data.user.id;

    // Service validates membership and persists message.
    // clientMessageId prevents duplicate retries.
    const message = await this.chatService.sendMessage({
      conversationId: data.conversationId,
      content: data.content,
      clientMessageId: data.clientMessageId,
      senderId: userId,
    });

    this.server
      .to(`conversation:${data.conversationId}`)
      .emit('message:new', message);

    return { success: true, message };
  }

  @SubscribeMessage('message:read')
  async markRead(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    data: {
      conversationId: string;
      messageId: string;
    },
  ) {
    const userId = client.data.user.id;

    const result = await this.chatService.markRead({
      ...data,
      userId,
    });

    this.server
      .to(`conversation:${data.conversationId}`)
      .emit('message:read', result);

    return { success: true };
  }

  @SubscribeMessage('conversation:join')
  async joinConversation(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    const userId = client.data.user.id;
    const { conversationId } = data;

    // Verify user belongs to this conversation
    const result = await this.chatService.joinConversation({
      conversationId,
      userId,
    });

    if (!result.success) {
      return result;
    }

    // Join Socket.IO room
    await client.join(`conversation:${conversationId}`);

    return {
      success: true,
      conversationId,
    };
  }

  @SubscribeMessage('conversation:leave')
  async leaveConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string },
  ) {
    await client.leave(`conversation:${data.conversationId}`);

    return {
      success: true,
      conversationId: data.conversationId,
    };
  }
}
