import { IsString } from 'class-validator';

export class AddUserToGroupDto {
  @IsString()
  groupId!: string;

  @IsString()
  userId!: string;
}
