import { IsNumber, IsString } from 'class-validator';

export class WebhookDto {
  @IsString()
  eventId!: string;

  @IsString()
  type!: string;

  @IsNumber()
  amount!: number;
}
