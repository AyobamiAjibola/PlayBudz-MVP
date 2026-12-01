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
import { AddUserToGroupDto } from './dto/AddUserDto';
import { performance } from 'node:perf_hooks';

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
    createdById?: string;
    members: {
      userId: string;
      role: MemberRole;
      isVisible?: boolean;
    }[];
  }) {
    return this.chatRepository.createConversation({
      type: data.type,
      name: data.name,
      directKey: data.directKey,
      createdById: data.createdById,
      members: {
        create: data.members,
      },
    });
  }

  async createGroupConversation(
    user: FirebaseUser,
    groupName: string,
    memberIds: string,
    imageUrl: string,
  ): Promise<ApiResponse<Conversation>> {
    const name = groupName.trim();

    if (!name) {
      throw new BadRequestException('Group name is required');
    }

    const creator = await this.findUser(user.uid);

    const inviteeIds = [
      ...new Set(
        memberIds
          .split(',')
          .map((id) => id.trim())
          .filter((id) => id !== '' && id !== creator.id),
      ),
    ];

    if (inviteeIds.length === 0) {
      throw new BadRequestException('Select at least one other member');
    }

    const inviteeCount = await this.prisma.user.count({
      where: { id: { in: inviteeIds } },
    });

    if (inviteeCount !== inviteeIds.length) {
      throw new BadRequestException('One or more selected users do not exist');
    }

    const conversation = await this.prisma.conversation.create({
      data: {
        type: 'GROUP',
        name,
        imageUrl: imageUrl,
        createdById: creator.id,
        members: {
          createMany: {
            data: [
              { userId: creator.id, role: 'ADMIN', isVisible: true },
              ...inviteeIds.map((userId) => ({
                userId,
                role: 'MEMBER' as const,
                isVisible: true,
              })),
            ],
          },
        },
      },
      include: { members: true },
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
              isVisible: true,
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
    dto: AddUserToGroupDto,
  ): Promise<ApiResponse<Conversation>> {
    const u = await this.findUser(user.uid);

    const group = await this.chatRepository.findUniqueConversation({
      where: {
        id: dto.groupId,
        type: 'GROUP',
      },
    });

    if (!group) {
      throw new NotFoundException('Group not found.');
    }

    // Authorize the logged-in user, not dto.userId.
    const requesterMembership = await this.prisma.conversationMember.findUnique(
      {
        where: {
          conversationId_userId: {
            conversationId: dto.groupId,
            userId: u.id,
          },
        },
      },
    );

    if (!requesterMembership || requesterMembership.role !== 'ADMIN') {
      throw new ForbiddenException(
        'Only group admins can add users to this group.',
      );
    }

    const targetUser = await this.userRepository.findUnique({
      where: { id: dto.userId },
    });

    if (!targetUser) {
      throw new NotFoundException('User not found');
    }

    const existingMember = await this.prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: {
          conversationId: dto.groupId,
          userId: targetUser.id,
        },
      },
    });

    if (existingMember) {
      throw new ConflictException('User is already a member of this group.');
    }

    const conversation = await this.prisma.conversation.update({
      where: {
        id: dto.groupId,
      },
      data: {
        members: {
          create: {
            userId: targetUser.id,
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
    const u = await this.findUser(user.uid);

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
      await this.prisma.conversationMember.update({
        where: {
          conversationId_userId: {
            conversationId: existingConversation.id,
            userId: u.id,
          },
        },
        data: {
          isVisible: true,
        },
      });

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
        createdById: u.id,
        members: [
          {
            userId: u.id,
            role: 'MEMBER',
            isVisible: true,
          },
          {
            userId: recipientId,
            role: 'MEMBER',
            isVisible: false,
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

        // Handle simultaneous Start Chat requests.
        await this.prisma.conversationMember.update({
          where: {
            conversationId_userId: {
              conversationId: conversation.id,
              userId: u.id,
            },
          },
          data: {
            isVisible: true,
          },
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

  async _sendMessage(data: SendMessageInput) {
    const { conversationId, senderId, content, clientMessageId } = data;

    const trimmedContent = content.trim();

    if (!trimmedContent) {
      throw new BadRequestException('Message content cannot be empty');
    }

    const isMember = await this.chatRepository.isConversationMember(
      conversationId,
      senderId,
    );

    if (!isMember) {
      throw new ForbiddenException('You are not a member of this conversation');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const message = await tx.message.upsert({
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

      // Make conversation visible to all members
      await tx.conversationMember.updateMany({
        where: {
          conversationId,
          isVisible: false,
        },
        data: {
          isVisible: true,
        },
      });

      // Retrieve members for Socket.IO notifications
      const members = await tx.conversationMember.findMany({
        where: {
          conversationId,
        },
        select: {
          userId: true,
        },
      });

      return {
        message,
        memberIds: members.map((member) => member.userId),
      };
    });

    return result;
  }

  async sendMessage(data: SendMessageInput) {
    const { conversationId, senderId, content, clientMessageId } = data;

    const trimmedContent = content.trim();

    if (!trimmedContent) {
      throw new BadRequestException('Message content cannot be empty');
    }

    const isMember = await this.chatRepository.isConversationMember(
      conversationId,
      senderId,
    );

    if (!isMember) {
      throw new ForbiddenException('You are not a member of this conversation');
    }

    let isNewMessage = false;

    try {
      const message = await this.prisma.$transaction(async (tx) => {
        // Check for an existing message
        const existingMessage = await tx.message.findUnique({
          where: {
            senderId_clientMessageId: {
              senderId,
              clientMessageId,
            },
          },
        });

        if (existingMessage) {
          if (existingMessage.conversationId !== conversationId) {
            throw new BadRequestException(
              'clientMessageId belongs to another conversation',
            );
          }

          return existingMessage;
        }

        // Create a new message
        const newMessage = await tx.message.create({
          data: {
            conversationId,
            senderId,
            content: trimmedContent,
            clientMessageId,
          },
        });

        // Update conversation activity timestamp
        await tx.conversation.update({
          where: {
            id: conversationId,
          },
          data: {
            updatedAt: newMessage.createdAt,
          },
        });

        // Make the conversation visible to all members
        await tx.conversationMember.updateMany({
          where: {
            conversationId,
            isVisible: false,
          },
          data: {
            isVisible: true,
          },
        });

        isNewMessage = true;

        return newMessage;
      });

      const members = await this.prisma.conversationMember.findMany({
        where: {
          conversationId,
        },
        select: {
          userId: true,
        },
      });

      return {
        message,
        memberIds: members.map((member) => member.userId),
        isNewMessage,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existing = await this.prisma.message.findUnique({
          where: {
            senderId_clientMessageId: {
              senderId,
              clientMessageId,
            },
          },
        });

        if (!existing) throw error;

        if (existing.conversationId !== conversationId) {
          throw new BadRequestException(
            'clientMessageId belongs to another conversation',
          );
        }

        return {
          message: existing,
          memberIds: await this.prisma.conversationMember
            .findMany({
              where: { conversationId },
              select: { userId: true },
            })
            .then((members) => members.map((m) => m.userId)),
          isNewMessage: false,
        };
      }

      throw error;
    }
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
    const membership = await this.prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId,
        },
      },
    });

    if (!membership) {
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

    // Never move the read position backwards
    if (membership.lastReadAt && membership.lastReadAt >= message.createdAt) {
      return {
        success: true,
        message: 'Already marked as read',
      };
    }

    // Advance the read position only if newer
    // const result = await this.prisma.conversationMember.updateMany({
    //   where: {
    //     conversationId,
    //     userId,
    //     OR: [{ lastReadAt: null }, { lastReadAt: { lt: message.createdAt } }],
    //   },
    //   data: {
    //     lastReadAt: message.createdAt,
    //   },
    // });
    await this.prisma.conversationMember.update({
      where: {
        conversationId_userId: {
          conversationId,
          userId,
        },
      },
      data: {
        lastReadAt: message.createdAt,
      },
    });

    // Return updated read position
    return {
      success: true,
      message: 'Messages marked as read',
      // conversationId,
      // userId,
      // messageId,
      // lastReadAt: message.createdAt,
      // updated: result.count > 0,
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

  async getMyConversations(
    user: FirebaseUser,
    page: number = 1,
    limit: number = 50,
    search?: string,
    type: 'ALL' | 'DIRECT' | 'GROUP' = 'ALL',
  ) {
    const startTime = performance.now();
    const u = await this.findUser(user.uid);

    const currentPage = Math.max(1, page);
    const pageSize = Math.min(100, Math.max(1, limit));
    const skip = (currentPage - 1) * pageSize;

    const conditions: Prisma.ConversationWhereInput[] = [
      {
        members: {
          some: {
            userId: u.id,
            isVisible: true,
          },
        },
      },
    ];

    if (type !== 'ALL') {
      conditions.push({
        type,
      });
    }

    const searchTerm = search?.trim();

    if (searchTerm) {
      conditions.push({
        OR: [
          // Search group conversations by group name
          {
            type: 'GROUP',
            name: {
              contains: searchTerm,
              mode: 'insensitive',
            },
          },

          // Search direct conversations by the other user's name
          {
            type: 'DIRECT',
            members: {
              some: {
                userId: {
                  not: u.id,
                },
                user: {
                  fullName: {
                    contains: searchTerm,
                    mode: 'insensitive',
                  },
                },
              },
            },
          },
        ],
      });
    }

    const where: Prisma.ConversationWhereInput = {
      AND: conditions,
    };

    const transactionStart = performance.now();

    const [conversations, total] = await this.prisma.$transaction([
      this.prisma.conversation.findMany({
        where,
        skip,
        take: pageSize,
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
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      }),

      this.prisma.conversation.count({
        where,
      }),
    ]);

    // Get IDs of conversations returned on this page
    const conversationIds = conversations.map(
      (conversation) => conversation.id,
    );

    // Fetch unread counts for all conversations in one query
    const unreadCounts =
      conversationIds.length > 0
        ? await this.prisma.$queryRaw<
            Array<{
              conversationId: string;
              unreadCount: bigint;
            }>
          >(Prisma.sql`
        SELECT
          m."conversationId" AS "conversationId",
          COUNT(*) AS "unreadCount"
        FROM "Message" AS m
        INNER JOIN "ConversationMember" AS cm
          ON cm."conversationId" = m."conversationId"
        WHERE cm."userId" = ${u.id}
          AND m."conversationId" IN (${Prisma.join(conversationIds)})
          AND m."senderId" <> ${u.id}
          AND m."createdAt" > COALESCE(
            cm."lastReadAt",
            cm."joinedAt",
            TIMESTAMP '1970-01-01 00:00:00'
          )
        GROUP BY m."conversationId"
      `)
        : [];

    // Convert query results into a lookup map
    const unreadCountMap = new Map(
      unreadCounts.map((row) => [row.conversationId, Number(row.unreadCount)]),
    );

    console.log(
      `[PERFORMANCE] Conversation transaction: ${(
        performance.now() - transactionStart
      ).toFixed(2)} ms`,
    );

    const unreadStart = performance.now();

    // const data = await Promise.all(
    //   conversations.map(async (conversation) => {
    //     const isGroup = conversation.type === 'GROUP';

    //     const otherUser = conversation.members.find(
    //       (member) => member.userId !== u.id,
    //     );

    //     const myMembership = conversation.members.find(
    //       (member) => member.userId === u.id,
    //     );

    //     const lastMessage = conversation.messages[0] ?? null;

    //     const unreadCount = await this.prisma.message.count({
    //       where: {
    //         conversationId: conversation.id,

    //         // Don't count my own messages
    //         senderId: {
    //           not: u.id,
    //         },

    //         // Only count messages newer than last read
    //         createdAt: {
    //           gt:
    //             myMembership?.lastReadAt ??
    //             myMembership?.joinedAt ??
    //             new Date(0),
    //         },
    //       },
    //     });

    //     return {
    //       id: conversation.id,
    //       type: conversation.type,

    //       name: isGroup
    //         ? conversation.name
    //         : (otherUser?.user.fullName ?? null),

    //       avatar: isGroup
    //         ? conversation.imageUrl
    //         : (otherUser?.user.image ?? null),

    //       lastMessage,
    //       unreadCount,
    //       membersCount: conversation.members.length,
    //       updatedAt: conversation.updatedAt,
    //     };
    //   }),
    // );

    const data = conversations.map((conversation) => {
      const isGroup = conversation.type === 'GROUP';

      const otherUser = conversation.members.find(
        (member) => member.userId !== u.id,
      );

      const lastMessage = conversation.messages[0] ?? null;
      const lastSender = lastMessage
        ? conversation.members.find(
            (member) => member.userId === lastMessage.senderId,
          )
        : undefined;

      // Read the count from the map instead of querying PostgreSQL
      const unreadCount = unreadCountMap.get(conversation.id) ?? 0;

      return {
        id: conversation.id,
        type: conversation.type,

        name: isGroup ? conversation.name : (otherUser?.user.fullName ?? null),

        avatar: isGroup
          ? conversation.imageUrl
          : (otherUser?.user.image ?? null),

        recipientId: isGroup ? null : (otherUser?.userId ?? null),
        lastMessage: lastMessage
          ? {
              ...lastMessage,
              senderName: lastSender?.user.fullName ?? null,
            }
          : null,
        unreadCount,
        membersCount: conversation.members.length,
        updatedAt: conversation.updatedAt,
      };
    });

    console.log(
      `[PERFORMANCE] Unread count processing: ${(
        performance.now() - unreadStart
      ).toFixed(2)} ms`,
    );

    const duration = performance.now() - startTime;

    console.log(
      `[PERFORMANCE] Total service execution: ${duration.toFixed(2)} ms`,
    );

    return {
      success: true,
      message: 'Conversations retrieved successfully',
      data,
      pagination: {
        page: currentPage,
        limit: pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        hasNextPage: currentPage * pageSize < total,
      },
    };
  }

  async getConversationMessages(
    user: FirebaseUser,
    conversationId: string,
    page: number = 1,
    limit: number = 30,
  ) {
    const u = await this.findUser(user.uid);

    const isMember = await this.chatRepository.isConversationMember(
      conversationId,
      u.id,
    );

    if (!isMember) {
      throw new ForbiddenException('You are not a member of this conversation');
    }

    const currentPage = Math.max(1, page);
    const pageSize = Math.min(100, Math.max(1, limit));

    const skip = (currentPage - 1) * pageSize;

    const [messages, total] = await Promise.all([
      this.chatRepository.findConversationMessages(
        conversationId,
        skip,
        pageSize,
      ),
      this.chatRepository.countConversationMessages(conversationId),
    ]);

    return {
      success: true,
      message: 'Messages retrieved successfully',
      data: messages,
      pagination: {
        page: currentPage,
        limit: pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        hasNextPage: currentPage * pageSize < total,
      },
    };
  }
}
