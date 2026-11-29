import { Module } from '@nestjs/common';
import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';
import { PrismaModule } from 'src/prisma/prisma.module';
import { ChatGateway } from './chat.gateway';
import { ChatRepository } from './chat.repository';
import { UsersModule } from '../users/users.module';
import { ConfigModule } from '@nestjs/config';
import { AppAuthGuard } from '../auth/guards/app-auth.guard';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { MockFirebaseAuthGuard } from '../auth/mock-firebase-auth.guard';
import { FirebaseModule } from 'src/firebase/firebase.module';

@Module({
  imports: [PrismaModule, UsersModule, ConfigModule, FirebaseModule],
  controllers: [ChatController],
  providers: [
    ChatService,
    ChatGateway,
    ChatRepository,
    AppAuthGuard,
    FirebaseAuthGuard,
    MockFirebaseAuthGuard,
  ],
  exports: [ChatService],
})
export class ChatModule {}
