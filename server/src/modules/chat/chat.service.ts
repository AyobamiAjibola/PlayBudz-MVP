import {
  Injectable,
  ForbiddenException,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { ChatRepository } from './chat.repository';
import { UsersRepository } from '../users/users.repository';
import { Prisma } from 'src/generated/prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { ApiResponse } from 'src/common/types/api-response.type';
import {
  Conversation,
  ConversationType,
  MemberRole,
} from 'src/generated/prisma/browser';
import { FirebaseUser } from 'src/common/types/authenticated-user.type';

interface SendMessageInput {
  conversationId: string;
  senderId: string;
  content: string;
  clientMessageId: string;
}

@Injectable()
export class ChatService {
  constructor(
    private readonly chatRepository: ChatRepository,
    private readonly userRepository: UsersRepository,
    private readonly prisma: PrismaService,
  ) {}

  private async findUser(userUid: string) {
    const u = await this.userRepository.findUnique({
      where: { firebaseUid: userUid },
    });

    if (!u) {
      throw new NotFoundException('User not found');
    }

    return u;
  }

  private async createConversation(data: {
    type: ConversationType;
    name?: string;
    directKey?: string;
    members: {
      userId: string;
      role: MemberRole;
    }[];
  }) {
    return this.chatRepository.createConversation({
      type: data.type,
      name: data.name,
      directKey: data.directKey,
      members: {
        create: data.members,
      },
    });
  }

  async createGroupConversation(
    user: FirebaseUser,
    groupName: string,
  ): Promise<ApiResponse<Conversation>> {
    const u = await this.findUser(user.uid);

    const name = groupName.trim();

    if (!name) {
      throw new BadRequestException('Group name is required');
    }

    const conversation = await this.createConversation({
      type: 'GROUP',
      name,
      members: [
        {
          userId: u.id,
          role: 'ADMIN',
        },
      ],
    });

    return {
      success: true,
      message: 'Successful',
      data: conversation,
    };
  }

  async addUsersToGroup(
    user: FirebaseUser,
    dto: {
      memberIds: string[];
      groupId: string;
    },
  ): Promise<ApiResponse<Conversation>> {
    await this.findUser(user.uid);

    const group = await this.chatRepository.findUniqueConversation({
      where: {
        id: dto.groupId,
        type: 'GROUP',
      },
    });

    if (!group) {
      throw new NotFoundException('Group not found.');
    }

    // Remove duplicate member IDs
    const uniqueMemberIds = [...new Set(dto.memberIds)];

    if (uniqueMemberIds.length === 0) {
      throw new BadRequestException('At least one member is required.');
    }

    // Verify that all invited users exist
    const users = await this.prisma.user.findMany({
      where: {
        id: { in: uniqueMemberIds },
      },
      select: { id: true },
    });

    if (users.length !== uniqueMemberIds.length) {
      throw new BadRequestException('One or more selected users do not exist');
    }

    const conversation = await this.prisma.conversation.update({
      where: {
        id: group.id,
      },
      data: {
        members: {
          createMany: {
            data: dto.memberIds.map((userId) => ({
              userId,
              role: 'MEMBER' as const,
            })),
            skipDuplicates: true,
          },
        },
      },
      include: {
        members: true,
      },
    });

    return {
      success: true,
      message: 'Successful',
      data: conversation,
    };
  }

  async addUserToGroup(
    user: FirebaseUser,
    groupId: string,
  ): Promise<ApiResponse<Conversation>> {
    const u = await this.findUser(user.uid);

    const group = await this.chatRepository.findUniqueConversation({
      where: {
        id: groupId,
        type: 'GROUP',
      },
    });

    if (!group) {
      throw new NotFoundException('Group not found.');
    }

    // Check if user is already a member
    const existingMember = await this.prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: {
          conversationId: groupId,
          userId: u.id,
        },
      },
    });

    if (existingMember) {
      throw new ConflictException('User is already a member of this group.');
    }

    const conversation = await this.prisma.conversation.update({
      where: {
        id: groupId,
      },
      data: {
        members: {
          create: {
            userId: u.id,
            role: 'MEMBER',
          },
        },
      },
      include: {
        members: true,
      },
    });

    return {
      success: true,
      message: 'User added to group successfully.',
      data: conversation,
    };
  }

  async createDirectConversation(
    user: FirebaseUser,
    recipientId: string,
  ): Promise<ApiResponse<Conversation>> {
    const u = await this.userRepository.findUnique({
      where: { firebaseUid: user.uid },
    });

    if (!u) {
      throw new NotFoundException('User not found');
    }

    if (u.id === recipientId) {
      throw new BadRequestException(
        'You cannot start a conversation with yourself',
      );
    }

    const recipient = await this.userRepository.findUnique({
      where: { id: recipientId },
      select: { id: true },
    });

    if (!recipient) {
      throw new NotFoundException('Recipient not found');
    }

    const directKey = [u.id, recipientId].sort().join(':');

    const existingConversation =
      await this.chatRepository.findUniqueConversation({
        where: { directKey },
        include: {
          members: true,
        },
      });

    if (existingConversation) {
      return {
        success: true,
        message: 'Successful',
        data: existingConversation,
      };
    }

    try {
      const conversation = await this.createConversation({
        type: 'DIRECT',
        directKey,
        members: [
          {
            userId: u.id,
            role: 'MEMBER',
          },
          {
            userId: recipientId,
            role: 'MEMBER',
          },
        ],
      });

      return {
        success: true,
        message: 'Successful',
        data: conversation,
      };
    } catch (error) {
      // Handle simultaneous requests creating
      // the same conversation
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const conversation = await this.prisma.conversation.findFirstOrThrow({
          where: { directKey },
          include: { members: true },
        });

        return {
          success: true,
          message: 'Successful',
          data: conversation,
        };
      }

      throw error;
    }
  }

  async sendMessage(data: SendMessageInput) {
    const { conversationId, senderId, content, clientMessageId } = data;

    const trimmedContent = content.trim();

    if (!trimmedContent) {
      throw new BadRequestException('Message content cannot be empty');
    }

    // Verify sender belongs to conversation
    const member = await this.chatRepository.isConversationMember(
      conversationId,
      senderId,
    );

    if (!member) {
      throw new ForbiddenException('You are not a member of this conversation');
    }

    // Create message only if it doesn't already exist
    const message = await this.prisma.message.upsert({
      where: {
        senderId_clientMessageId: {
          senderId,
          clientMessageId,
        },
      },
      create: {
        conversationId,
        senderId,
        content: trimmedContent,
        clientMessageId,
      },
      update: {},
    });

    return message;
  }

  async markRead({
    conversationId,
    messageId,
    userId,
  }: {
    conversationId: string;
    messageId: string;
    userId: string;
  }) {
    // Verify user belongs to conversation
    const member = await this.prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId,
        },
      },
    });

    if (!member) {
      throw new ForbiddenException('You are not a member of this conversation');
    }

    // Find the message
    const message = await this.prisma.message.findFirst({
      where: {
        id: messageId,
        conversationId,
      },
      select: {
        id: true,
        createdAt: true,
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    // Advance the read position only if newer
    const result = await this.prisma.conversationMember.updateMany({
      where: {
        conversationId,
        userId,
        OR: [{ lastReadAt: null }, { lastReadAt: { lt: message.createdAt } }],
      },
      data: {
        lastReadAt: message.createdAt,
      },
    });

    // Return updated read position
    return {
      conversationId,
      userId,
      messageId,
      lastReadAt: message.createdAt,
      updated: result.count > 0,
    };
  }

  async joinConversation({
    conversationId,
    userId,
  }: {
    conversationId: string;
    userId: string;
  }) {
    const isMember = await this.chatRepository.isConversationMember(
      conversationId,
      userId,
    );

    if (!isMember) {
      return {
        success: false,
        message: 'You are not a member of this conversation',
      };
    }

    return {
      success: true,
      conversationId,
    };
  }

  async getMyConversations(user: FirebaseUser) {
    const u = await this.findUser(user.uid);

    const conversations = await this.prisma.conversation.findMany({
      where: {
        members: {
          some: {
            userId: u.id,
          },
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                image: true,
              },
            },
          },
        },
        messages: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 1,
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });

    return conversations.map((conversation) => {
      const otherUser = conversation.members.find(
        (member) => member.userId !== u.id,
      );

      const lastMessage = conversation.messages[0] ?? null;

      return {
        id: conversation.id,
        type: conversation.type,

        name:
          conversation.type === 'GROUP'
            ? conversation.name
            : otherUser?.user.fullName,

        avatar:
          conversation.type === 'GROUP'
            ? conversation.imageUrl
            : otherUser?.user.image,

        lastMessage,
        updatedAt: conversation.updatedAt,
      };
    });
  }
}
