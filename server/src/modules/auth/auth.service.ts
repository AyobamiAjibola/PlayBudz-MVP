import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersRepository } from '../users/users.repository';
import { FirebaseService } from 'src/firebase/firebase.service';
import { LoginDto, LoginFirebaseDto } from './dto/sign-in-dto';
import { EmailService } from 'src/email/email.service';
import { ApiResponse } from 'src/common/types/api-response.type';
import { User } from 'src/generated/prisma/browser';
import { RedisService } from 'src/redis/redis.service';
import { FirebaseUser } from 'src/common/types/authenticated-user.type';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';

type TokenPayload = {
  email: string;
  sub: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly usersRepository: UsersRepository,
    private readonly firebaseService: FirebaseService,
    private readonly emailService: EmailService,
    private readonly redisService: RedisService,
    private readonly configService: ConfigService,
  ) {}

  async createAdmin(dto: LoginDto) {
    const user = await this.usersRepository.findUniqueAdmin({
      where: { email: dto.email },
    });

    if (user) {
      throw new UnauthorizedException('User admin already exist');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    await this.usersRepository.createAdmin({
      ...dto,
      password: hashedPassword,
    });

    return {
      message: 'Successful',
    };
  }

  async adminProfile(
    user: FirebaseUser,
  ): Promise<ApiResponse<{ email: string; id: string }>> {
    const u = await this.usersRepository.findUniqueAdmin({
      where: { id: user.id },
    });

    if (!u) {
      throw new BadRequestException('User does not exist.');
    }

    const userData = {
      email: u.email,
      id: u.id,
    };

    return {
      success: true,
      message: 'Successful.',
      data: userData,
    };
  }

  async loginAdmin(dto: LoginDto) {
    try {
      const user = await this.usersRepository.findUniqueAdmin({
        where: { email: dto.email },
      });

      if (!user) {
        throw new UnauthorizedException('Invalid credentials');
      }

      const isPasswordValid = await bcrypt.compare(dto.password, user.password);

      if (!isPasswordValid) {
        throw new UnauthorizedException('Invalid credentials');
      }

      const payload = {
        sub: user.id,
        email: user.email,
      };

      const accessToken = await this.jwtService.signAsync(payload, {
        secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: '15m',
      });

      const refreshToken = await this.jwtService.signAsync(payload, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: '7d',
      });

      const hashedRefreshToken = await bcrypt.hash(refreshToken, 10);

      await this.usersRepository.updateAdmin(
        { id: user.id },
        { refreshToken: hashedRefreshToken },
      );

      return {
        accessToken,
        refreshToken,
      };
    } catch (error) {
      console.error('LOGIN ERROR:', error);
      throw error;
    }
  }

  async refreshAccessToken(refreshToken: string) {
    try {
      const payload: TokenPayload = await this.jwtService.verifyAsync(
        refreshToken,
        {
          secret: this.configService.get('JWT_REFRESH_SECRET'),
        },
      );

      const userId = payload.sub;

      const user = await this.usersRepository.findUniqueAdmin({
        where: { id: userId },
      });

      if (!user) {
        throw new UnauthorizedException();
      }

      const accessToken = await this.jwtService.signAsync(
        {
          sub: user.id,
          email: user.email,
        },
        {
          secret: this.configService.get('JWT_ACCESS_SECRET'),
          expiresIn: '15m',
        },
      );

      return {
        accessToken,
      };
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  async sendOtp(dto: { email: string }): Promise<ApiResponse<string>> {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    console.log(otp, 'otp code');
    await this.redisService.set(`otp:${dto.email}`, otp, 300);

    await this.emailService.sendOtp(dto.email, otp);

    return {
      success: true,
      message: 'OTP sent successfully.',
      data: otp,
    };
  }

  async verifyOtp(dto: {
    email: string;
    otp: string;
  }): Promise<ApiResponse<null>> {
    const storedOtp = await this.redisService.get(`otp:${dto.email}`);

    if (!storedOtp) {
      throw new BadRequestException('OTP has expired.');
    }

    if (storedOtp !== dto.otp) {
      throw new BadRequestException('Invalid OTP.');
    }

    await this.redisService.del(`otp:${dto.email}`);

    return {
      success: true,
      message: 'OTP sent successfully.',
      data: null,
    };
  }

  async profile(user: FirebaseUser): Promise<ApiResponse<User>> {
    const u = await this.usersRepository.findUnique({
      where: { firebaseUid: user.uid },
      include: {
        interests: true,
        location: true,
      },
    });

    if (!u) {
      throw new BadRequestException('User does not exist.');
    }

    return {
      success: true,
      message: 'Successful.',
      data: u,
    };
  }

  async loginFirebase(dto: LoginFirebaseDto): Promise<ApiResponse<User>> {
    const decoded = await this.firebaseService.verifyIdToken(dto.idToken);

    const firebaseUid = decoded.uid;
    const email = decoded.email;
    const provider = decoded.firebase?.sign_in_provider;

    let user = await this.usersRepository.findUnique({
      where: { firebaseUid },
    });

    if (!user) {
      const shouldAutoCreate =
        provider === 'google.com' || provider === 'apple.com';

      // if (!shouldAutoCreate) {
      //   throw new UnauthorizedException(
      //     'User account not found. Please register first.',
      //   );
      // }

      // user = await this.usersRepository.create({
      //   firebaseUid,
      //   email: email as string,
      //   provider,
      // });
      if (shouldAutoCreate) {
        user = await this.usersRepository.create({
          fullName: decoded.name as string,
          firebaseUid,
          provider,
          email: email as string,
          image: provider === 'google.com' ? (decoded.picture ?? '') : '',
        });
      }
    }

    return {
      success: true,
      message: 'Successful.',
      data: user as User,
    };
  }
}
