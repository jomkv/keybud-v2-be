import { Injectable } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';

type NotificationBase = {
  recipientId: number;
  senderId: number;
  // ...other shared fields
};

type StatusNotification = NotificationBase & {
  type: Exclude<NotificationType, 'USER_FOLLOW'>;
  statusId: number; // required
};

type UserFollowNotification = NotificationBase & {
  type: 'USER_FOLLOW';
  statusId?: never; // forbidden
};

type CreateNotificationInput = StatusNotification | UserFollowNotification;

@Injectable()
export class NotificationService {
  constructor(private readonly prismaService: PrismaService) {}

  create(
    input: CreateNotificationInput,
    client: Prisma.TransactionClient = this.prismaService,
  ) {
    const { recipientId, senderId, type, statusId } = input;

    if (type !== NotificationType.USER_FOLLOW && statusId === null) {
      throw new Error('statusId is required for this notification type');
    }

    // Create notification to DB
    return client.notification.create({
      data: {
        ...input,
        statusId: type === NotificationType.USER_FOLLOW ? null : statusId,
      },
    });

    // Send via websocket (need to update module)
  }
}
