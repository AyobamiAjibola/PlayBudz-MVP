import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticatedRequest } from 'src/common/types/authenticated-user.type';

const simulatedUserOne = {
  uid: 'YGHQwYQLDodCPLH9wMMe0CDS9TL2',
  email: 'ayurbarmi5@gmail.com',
  id: '209ef1f6-bd14-4415-a3b4-85361be7e7ef',
};

const simulatedUserTwo = {
  uid: '1oqFFJrIAaZj5brSSwuh16nXE8v1',
  email: 'ayobamiajibola46@gmail.com',
  id: '61858aa6-84f9-4846-a0f2-f5588a4e9330',
};

const MOCK_USER_ONE_TOKEN = 'mock-user-one-token';
const MOCK_USER_TWO_TOKEN = 'mock-user-two-token';

@Injectable()
export class MockFirebaseAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    const authHeader = request.headers.authorization;

    if (!authHeader) {
      throw new UnauthorizedException('Authentication token is required');
    }

    const [type, token] = authHeader.split(' ');

    if (
      type !== 'Bearer' ||
      (token !== MOCK_USER_ONE_TOKEN && token !== MOCK_USER_TWO_TOKEN)
    ) {
      throw new UnauthorizedException('Invalid authentication token');
    }

    request.user =
      token === MOCK_USER_ONE_TOKEN ? simulatedUserOne : simulatedUserTwo;

    return true;
  }
}
