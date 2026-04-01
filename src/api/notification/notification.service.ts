import { Injectable } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { NotificationGateway } from './gateways/notification.gateway';

type NotificationBase = {
  recipientId: number;
  senderId: number;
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

export type PopulatedNotification = Prisma.NotificationGetPayload<{
  include: {
    status: {
      select: {
        id: true;
        title: true;
        description: true;
      };
    };
    sender: {
      select: {
        id: true;
        username: true;
        bio: true;
      };
    };
  };
}>;

@Injectable()
export class NotificationService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly notificationGateway: NotificationGateway,
  ) {}

  /**
   * Creates a new notification in the database and emits it via the notification gateway.
   *
   * @param {CreateNotificationInput} input - The data required to create the notification.
   * @param {Prisma.TransactionClient} [client=this.prismaService] - Optional Prisma transaction client for transactional operations.
   * @returns {Promise<PopulatedNotification>} The newly created notification with populated status and sender fields.
   * @throws {Error} If statusId is required but not provided for the notification type.
   *
   * @example
   * const notification = await notificationService.create({
   *   recipientId: 1,
   *   senderId: 2,
   *   type: 'STATUS_LIKE',
   *   statusId: 123,
   * });
   */
  async create(
    input: CreateNotificationInput,
    client: Prisma.TransactionClient = this.prismaService,
  ) {
    const { recipientId, senderId, type, statusId } = input;

    if (type !== NotificationType.USER_FOLLOW && statusId === null) {
      throw new Error('statusId is required for this notification type');
    }

    // Create notification to DB
    const newNotification: PopulatedNotification =
      await client.notification.create({
        data: {
          ...input,
          statusId: statusId ? statusId : null,
        },
        include: {
          status: {
            select: {
              id: true,
              title: true,
              description: true,
            },
          },
          sender: {
            select: {
              id: true,
              username: true,
              bio: true,
            },
          },
        },
      });

    this.notificationGateway.emitNewNotification(newNotification);

    return newNotification;
  }
}
