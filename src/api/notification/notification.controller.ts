import { Controller, Get } from '@nestjs/common';
import { RequestService } from 'src/request/request.service';
import { NotificationService } from './notification.service';

@Controller('notification')
export class NotificationController {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly requestService: RequestService,
  ) {}

  @Get()
  create() {
    const user = this.requestService.getUser();

    return this.notificationService.getAll(user.id);
  }
}
