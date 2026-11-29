import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersRepository } from './users.repository';
import { ApiResponse } from 'src/common/types/api-response.type';
import { User, Prisma, UserInterest } from 'src/generated/prisma/browser';
import { AppLoggerService } from 'src/shared/logger/logger.service';
import { FirebaseService } from 'src/firebase/firebase.service';
import type { FirebaseUser } from 'src/common/types/authenticated-user.type';
import { PrismaService } from 'src/prisma/prisma.service';

export interface UserLocation {
  name: string;
  latitude: number;
  longitude: number;
}

export interface InterestsType {
  interest: string;
  skill_level: string;
}

@Injectable()
export class UsersService {
  constructor(
    // @Inject(FIREBASE_PROVIDER) private readonly firebaseApp: admin.app.App,
    private readonly usersRepository: UsersRepository,
    private readonly logger: AppLoggerService,
    private readonly firebaseService: FirebaseService,
    private readonly prisma: PrismaService,
    // private auth: admin.auth.Auth;
  ) {
    // this.auth = this.firebaseApp.auth();
  }

  private async findUser(userUid: string) {
    const u = await this.usersRepository.findUnique({
      where: { firebaseUid: userUid },
    });

    if (!u) {
      throw new NotFoundException('User not found');
    }

    return u;
  }

  async getUserProfile(user: FirebaseUser): Promise<ApiResponse<User>> {
    const u = await this.findUser(user.uid);

    return {
      success: true,
      message: 'Successful',
      data: u,
    };
  }

  async getUser(id: string): Promise<ApiResponse<User | null>> {
    const user = await this.usersRepository.findUnique({
      where: { id },
    });

    if (!user) {
      this.logger.warn('User not found', {
        userId: id,
      });
      throw new NotFoundException('User does not exist');
    }

    return {
      success: true,
      message: 'Successful',
      data: user,
    };
  }

  async getUsers(): Promise<ApiResponse<User[]>> {
    const users = await this.usersRepository.findMany({});

    return {
      success: true,
      message: 'Successful',
      data: users,
    };
  }

  // async createUser(data: CreateUserDto): Promise<ApiResponse<User>> {
  //   const userExist = await this.usersRepository.findUnique({
  //     email: data.email,
  //   });
  //   if (userExist) {
  //     throw new ConflictException('User with email already exist.');
  //   }

  //   const hashedPassword = await bcrypt.hash(data.password, 10);

  //   const metadata = {
  //     ...data,
  //     password: hashedPassword,
  //   };
  //   const newUser = await this.usersRepository.create(metadata);

  //   return {
  //     success: true,
  //     message: 'Successful',
  //     data: newUser,
  //   };
  // }

  async updateUserProfile(
    dto: UpdateUserDto,
    user: FirebaseUser,
    imageUrl: string,
    location?: UserLocation,
    interests?: InterestsType,
  ): Promise<ApiResponse<User>> {
    const data = {
      image: imageUrl,
      dob: dto.dob,
      gender: dto.gender,
      biography: dto.biography,
      interests: { create: interests },
      location: { create: location },
      fullName: dto.fullName,
      registrationComplete: true,
    };

    const u = await this.usersRepository.findUnique({
      where: { firebaseUid: user.uid },
    });

    if (!u) {
      throw new NotFoundException('User not found');
    }

    const updatedUser = await this.usersRepository.update({ id: u.id }, data);

    return {
      success: true,
      message: 'Successful.',
      data: updatedUser,
    };
  }

  async createUserFirebase(data: CreateUserDto): Promise<ApiResponse<User>> {
    const decoded = await this.firebaseService.verifyIdToken(data.idToken);

    const firebaseUid = decoded.uid;
    const email = decoded.email;
    const provider = decoded.firebase?.sign_in_provider;

    if (!email) {
      throw new BadRequestException(
        'Firebase account does not contain an email address.',
      );
    }

    const existingUser = await this.usersRepository.findUnique({
      where: { firebaseUid },
    });

    if (existingUser) {
      return {
        success: true,
        message: 'User account already exists.',
        data: existingUser,
      };
    }

    const newUser = await this.usersRepository.create({
      fullName:
        provider === 'google.com'
          ? ((decoded.name as string) ?? '')
          : data.fullName,
      firebaseUid,
      provider,
      email: email,
      image: provider === 'google.com' ? (decoded.picture ?? '') : '',
    });

    return {
      success: true,
      message: 'Successful.',
      data: newUser,
    };
  }

  async updateUser(
    user: FirebaseUser,
    dto: UpdateUserDto,
    location?: UserLocation,
    interests?: InterestsType,
  ): Promise<ApiResponse<null>> {
    const u = await this.usersRepository.findUnique({
      where: { firebaseUid: user.uid },
    });

    if (!u) {
      throw new NotFoundException('User not found');
    }

    const data: Prisma.UserUpdateInput = {
      ...(dto.dob !== undefined && {
        dob: dto.dob,
      }),

      ...(dto.gender !== undefined && {
        gender: dto.gender,
      }),

      ...(dto.biography !== undefined && {
        biography: dto.biography,
      }),

      ...(dto.fullName !== undefined && {
        fullName: dto.fullName,
      }),

      ...(dto.notificationEnabled !== undefined && {
        notificationEnabled: dto.notificationEnabled,
      }),

      ...(dto.pushToken !== undefined && {
        pushToken: dto.pushToken,
      }),

      ...(interests !== undefined && {
        interests: {
          deleteMany: {},
          create: interests,
        },
      }),

      ...(location !== undefined && {
        location: {
          upsert: {
            create: location,
            update: location,
          },
        },
      }),
    };

    await this.usersRepository.update({ id: u.id }, data);

    return {
      success: true,
      message: 'Successfully updated notification.',
      data: null,
    };
  }

  async deleteUser(params: {
    where: Prisma.UserWhereUniqueInput;
  }): Promise<ApiResponse<null>> {
    const { where } = params;
    await this.usersRepository.delete(where);

    return {
      success: true,
      message: 'Successfully deleted user.',
      data: null,
    };
  }

  async findAllUsers(
    user: FirebaseUser,
    page: number = 1,
    limit: number = 10,
    search?: string,
  ): Promise<ApiResponse<{ users: User[]; count: number }>> {
    const skip = (page - 1) * limit;
    const u = await this.usersRepository.findUniqueAdmin({
      where: { email: 'playbudzapp@gmail.com' },
    });

    if (!u) {
      throw new UnauthorizedException('Not authorized');
    }

    const where: Prisma.UserWhereInput = {};

    if (search) {
      where.OR = [
        {
          fullName: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          gender: {
            contains: search,
            mode: 'insensitive',
          },
        },
      ];
    }

    const { users, total } = await this.usersRepository.findManyWithCount({
      skip,
      take: limit,
      where,
      orderBy: {
        createdAt: 'desc',
      },
    });

    return {
      success: true,
      message: 'Successful',
      data: { users: users, count: total },
    };
  }

  async findPlayersLikeYou(
    page: number = 1,
    limit: number = 10,
    user: FirebaseUser,
    search?: string,
  ): Promise<ApiResponse<any[]>> {
    const skip = (page - 1) * limit;

    const u = await this.usersRepository.findUnique({
      where: { firebaseUid: user.uid },
      include: { interests: true },
    });

    if (!u) {
      throw new NotFoundException('User not found');
    }

    const interestNames = u.interests.map((i: UserInterest) => i.interest);

    const where: Prisma.UserWhereInput = {
      id: {
        not: u.id,
      },
    };

    if (interestNames.length > 0) {
      where.interests = {
        some: {
          interest: {
            in: interestNames,
          },
        },
      };
    }

    if (search) {
      where.OR = [
        {
          fullName: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          gender: {
            contains: search,
            mode: 'insensitive',
          },
        },
      ];
    }

    const users = await this.usersRepository.findMany({
      skip,
      take: limit,
      where,
      orderBy: {
        createdAt: 'desc',
      },
    });

    const directKeys: string[] = users.map((player) =>
      [u.id, player.id].sort().join(':'),
    );

    const conversations = await this.prisma.conversation.findMany({
      where: {
        type: 'DIRECT',
        directKey: {
          in: directKeys,
        },
      },
      select: {
        id: true,
        directKey: true,
        members: {
          where: {
            userId: u.id,
          },
          select: {
            isVisible: true,
          },
        },
      },
    });

    const conversationMap = new Map(
      conversations.map((conversation) => [
        conversation.directKey,
        conversation,
      ]),
    );

    const finalUsers = users.map((player) => {
      const directKey = [u.id, player.id].sort().join(':');

      const conversation = conversationMap.get(directKey);

      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const hasStartedChat =
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        conversation?.members.some((member) => member.isVisible === true) ??
        false;

      const { pushToken, refreshToken, password, provider, ...playerData } =
        player;

      console.log(pushToken, refreshToken, password, provider);

      return {
        ...playerData,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        hasStartedChat,
        conversationId: hasStartedChat ? (conversation?.id ?? null) : null,
      };
    });

    return {
      success: true,
      message: 'Successful',
      data: finalUsers,
    };
  }
}
