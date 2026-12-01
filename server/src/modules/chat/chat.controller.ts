import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ChatService } from './chat.service';
import type { FirebaseUser } from 'src/common/types/authenticated-user.type';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { AppAuthGuard } from '../auth/guards/app-auth.guard';
import { AddUserToGroupDto } from './dto/AddUserDto';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { ImageTypeValidationPipe } from 'src/common/pipes/image-type-validation.pipe';
import { FileSizeValidationPipe } from 'src/common/pipes/file-size-validation.pipe';

type TypeFilter = 'ALL' | 'DIRECT' | 'GROUP';

@Controller('chat')
@UseGuards(AppAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('add-user-to-group')
  async addUserToGroup(
    @CurrentUser() user: FirebaseUser,
    @Body() body: AddUserToGroupDto,
  ) {
    return this.chatService.addUserToGroup(user, body);
  }

  @Post('direct/conversation')
  async createDirectConversation(
    @CurrentUser() user: FirebaseUser,
    @Body() body: { recipientId: string },
  ) {
    return this.chatService.createDirectConversation(user, body.recipientId);
  }

  @Post('create-chat-group')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: diskStorage({
        destination: './uploads/profile',
        filename: (req, file, cb) => {
          const fileName = `${randomUUID()}${extname(file.originalname)}`;
          cb(null, fileName);
        },
      }),
    }),
  )
  async createChatConversation(
    @CurrentUser() user: FirebaseUser,
    @Body() body: { groupName: string; memberIds: string },
    @UploadedFile(new FileSizeValidationPipe(), new ImageTypeValidationPipe())
    file: Express.Multer.File,
  ) {
    const imageUrl = file ? `/uploads/profile/${file.filename}` : '';
    return this.chatService.createGroupConversation(
      user,
      body.groupName,
      body.memberIds,
      imageUrl,
    );
  }

  @Post('add-users-to-group')
  async addUsersToGroup(
    @CurrentUser() user: FirebaseUser,
    @Body() body: { memberIds: string[]; groupId: string },
  ) {
    return this.chatService.addUsersToGroup(user, body);
  }

  @Get('get-user-conversations')
  async getUserConversations(
    @CurrentUser() user: FirebaseUser,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number,
    @Query('search') search?: string,
    @Query('type') type?: TypeFilter,
  ) {
    return await this.chatService.getMyConversations(
      user,
      page,
      limit,
      search,
      type,
    );
  }

  @Get('conversations/:conversationId/messages')
  async getConversationMessages(
    @CurrentUser() user: FirebaseUser,
    @Param('conversationId') conversationId: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(30), ParseIntPipe) limit: number,
  ) {
    return this.chatService.getConversationMessages(
      user,
      conversationId,
      page,
      limit,
    );
  }
}
