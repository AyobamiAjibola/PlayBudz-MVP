import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FirebaseAuthGuard } from './firebase-auth.guard';
import { MockFirebaseAuthGuard } from '../mock-firebase-auth.guard';

@Injectable()
export class AppAuthGuard implements CanActivate {
  constructor(
    private readonly configService: ConfigService,
    private readonly firebaseAuthGuard: FirebaseAuthGuard,
    private readonly mockFirebaseAuthGuard: MockFirebaseAuthGuard,
  ) {}

  canActivate(context: ExecutionContext) {
    const useMockAuth =
      this.configService.get<string>('NODE_ENV') === 'development' &&
      this.configService.get<string>('MOCK_AUTH') === 'true';

    if (useMockAuth) {
      return this.mockFirebaseAuthGuard.canActivate(context);
    }

    return this.firebaseAuthGuard.canActivate(context);
  }
}
