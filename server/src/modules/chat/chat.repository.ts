import { PrismaService } from 'src/prisma/prisma.service';
import { Injectable } from '@nestjs/common';
import { Conversation, Prisma } from 'src/generated/prisma/browser';

@Injectable()
export class ChatRepository {
  constructor(private readonly prisma: PrismaService) {}

  findUniqueConversation<T extends Prisma.ConversationFindUniqueArgs>(
    args: Prisma.SelectSubset<T, Prisma.ConversationFindUniqueArgs>,
  ) {
    return this.prisma.conversation.findUnique(args);
  }

  createConversation(
    data: Prisma.ConversationCreateInput,
  ): Promise<Conversation> {
    return this.prisma.conversation.create({
      data,
      include: {
        members: true,
      },
    });
  }

  async isConversationMember(
    conversationId: string,
    userId: string,
  ): Promise<boolean> {
    const member = await this.prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: {
          conversationId,
          userId,
        },
      },
      select: {
        id: true,
      },
    });

    return !!member;
  }
}
