import { Injectable } from '@nestjs/common';
import { WebhookDto } from './dto/WebhookDto';
import { PrismaService } from 'src/prisma/prisma.service';
import { Prisma } from 'src/generated/prisma/client';

@Injectable()
export class WebhookService {
  constructor(private readonly prisma: PrismaService) {}

  async processEvent(dto: WebhookDto) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return
    return await this.prisma.webhookEvent.create({
      data: {
        eventId: dto.eventId,
        type: dto.type,
        amount: dto.amount,
      },
    });
  }
}
