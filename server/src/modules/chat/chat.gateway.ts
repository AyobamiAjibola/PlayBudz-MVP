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
import { FirebaseService } from 'src/firebase/firebase.service';
import { UsersRepository } from '../users/users.repository';

@WebSocketGateway({
  namespace: 'chat',
  cors: {
    origin: process.env.ALLOWED_ORIGIN,
  },
})
export class ChatGateway {
  @WebSocketServer()
  server!: Server;

  private readonly onlineUsers = new Map<string, Set<string>>();

  constructor(
    private readonly chatService: ChatService,
    private readonly firebaseAuth: FirebaseService,
    private readonly usersRepository: UsersRepository,
  ) {}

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
    const senderId = client.data.user.id;

    // Service validates membership and persists message.
    // clientMessageId prevents duplicate retries.
    const { message, memberIds } = await this.chatService.sendMessage({
      conversationId: data.conversationId,
      senderId,
      content: data.content,
      clientMessageId: data.clientMessageId,
    });

    // Broadcast message to users currently
    // viewing this conversation
    this.server
      .to(`conversation:${data.conversationId}`)
      .emit('message:new', message);

    // Notify every conversation member
    // to update their conversation list
    const rooms = memberIds.map((userId) => `user:${userId}`);

    this.server.to(rooms).emit('conversation:updated', {
      conversationId: data.conversationId,
    });

    return { success: true, data: message };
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
    try {
      const userId = client.data.user.id;

      const result = await this.chatService.markRead({
        ...data,
        userId,
      });

      // Notify the conversation that read state changed
      this.server
        .to(`conversation:${data.conversationId}`)
        .emit('message:read', {
          conversationId: data.conversationId,
          userId,
          messageId: data.messageId,
        });

      // Refresh this user's conversation list unread count
      this.server.to(`user:${userId}`).emit('conversation:updated', {
        conversationId: data.conversationId,
      });

      return result;
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Unable to mark messages as read',
      };
    }
  }

  @SubscribeMessage('conversation:join')
  async joinConversation(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    try {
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
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Unable to join conversation',
      };
    }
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

  @SubscribeMessage('user:get-status')
  handleGetUserStatus(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { userId: string },
  ) {
    return {
      userId: data.userId,
      isOnline: this.onlineUsers.has(data.userId),
    };
  }

  async handleConnection(client: AuthenticatedSocket) {
    try {
      const token = client.handshake.auth?.token as string;

      if (typeof token !== 'string' || !token) {
        console.log('Socket authentication token missing');
        client.disconnect(true);
        return;
      }
      console.log('Firebase token received');
      // Verify Firebase ID token
      const decodedToken = await this.firebaseAuth.verifyIdToken(token);

      console.log('Decoded Firebase UID:', decodedToken.uid);

      // Find the user in Playbudz database
      const user = await this.usersRepository.findUnique({
        where: {
          firebaseUid: decodedToken.uid,
        },
        select: {
          id: true,
          firebaseUid: true,
          fullName: true,
        },
      });

      if (!user) {
        throw new Error('User not found');
      }

      // Attach user to socket
      client.data.user = user;

      if (!this.onlineUsers.has(user.id)) {
        this.onlineUsers.set(user.id, new Set());
      }

      this.onlineUsers.get(user.id)?.add(client.id);

      // Automatically join personal room
      await client.join(`user:${user.id}`);

      // Notify connected clients that this user is online
      this.server.emit('user:status', {
        userId: user.id,
        isOnline: true,
      });
    } catch (error) {
      console.error('Socket authentication failed:', error);
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    const userId = client.data.user?.id;

    if (!userId) return;

    const sockets = this.onlineUsers.get(userId);

    if (!sockets) return;

    sockets.delete(client.id);

    if (sockets.size === 0) {
      this.onlineUsers.delete(userId);

      this.server.emit('user:status', {
        userId,
        isOnline: false,
        lastSeen: new Date().toISOString(),
      });
    }
  }
}
