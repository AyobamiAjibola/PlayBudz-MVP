import { Module } from '@nestjs/common';
import { GamesController } from './games.controller';
import { GamesService } from './games.service';
import { GamesRepository } from './games.repository';
import { FirebaseService } from 'src/firebase/firebase.service';
import { UsersModule } from '../users/users.module';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AppAuthGuard } from '../auth/guards/app-auth.guard';
import { MockFirebaseAuthGuard } from '../auth/mock-firebase-auth.guard';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { PrismaModule } from 'src/prisma/prisma.module';

@Module({
  imports: [JwtModule.register({}), PrismaModule, UsersModule, PassportModule],
  controllers: [GamesController],
  providers: [
    GamesService,
    GamesRepository,
    FirebaseService,
    AppAuthGuard,
    MockFirebaseAuthGuard,
    FirebaseAuthGuard,
  ],
  exports: [GamesService, FirebaseService],
})
export class GamesModule {}
