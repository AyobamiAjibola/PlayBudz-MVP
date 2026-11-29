import { Body, Controller, Post } from '@nestjs/common';
import { WebhookService } from './webhook.service';
import { WebhookDto } from './dto/WebhookDto';

@Controller('webhooks')
export class WebhookController {
  constructor(private readonly webhookService: WebhookService) {}

  @Post()
  handleWebhook(@Body() body: WebhookDto) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.webhookService.processEvent(body);
  }
}
