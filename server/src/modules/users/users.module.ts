import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { UsersRepository } from './users.repository';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { FirebaseModule } from 'src/firebase/firebase.module';
import { MockFirebaseAuthGuard } from '../auth/mock-firebase-auth.guard';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { AppAuthGuard } from '../auth/guards/app-auth.guard';
import { PrismaModule } from 'src/prisma/prisma.module';

@Module({
  imports: [JwtModule.register({}), PassportModule, PrismaModule],
  controllers: [UsersController],
  providers: [
    UsersService,
    UsersRepository,
    FirebaseModule,
    MockFirebaseAuthGuard,
    FirebaseAuthGuard,
    AppAuthGuard,
  ],
  exports: [UsersService, UsersRepository],
})
export class UsersModule {}
