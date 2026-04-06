import { Injectable } from '@nestjs/common';
import { Notification, NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { NotificationGateway } from './gateways/notification.gateway';
import { NewNotificationPayload } from '@jomkv/keybud-v2-contracts';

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

type NotificationInput = StatusNotification | UserFollowNotification;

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

  private getNotificationQueryInclude(): Prisma.NotificationInclude {
    return {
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
    };
  }

  private buildPayload(
    populatedNotif: PopulatedNotification,
  ): NewNotificationPayload {
    const payload: NewNotificationPayload = {
      notificationId: populatedNotif.id,
      recipientId: populatedNotif.recipientId,
      type: populatedNotif.type,
      sender: {
        userId: populatedNotif.sender.id,
        username: populatedNotif.sender.username,
        bio: populatedNotif.sender.bio,
      },
      createdAt: populatedNotif.createdAt,
    };

    if (
      populatedNotif.type !== NotificationType.USER_FOLLOW &&
      populatedNotif.status
    ) {
      payload.status = {
        id: populatedNotif.status.id,
        title: populatedNotif.status.title,
        description: populatedNotif.status.description,
      };
    }

    return payload;
  }

  async getAll(userId: number): Promise<NewNotificationPayload[]> {
    const userNotifs = await this.prismaService.notification.findMany({
      where: { recipientId: userId },
      include: this.getNotificationQueryInclude(),
    });

    const userNotifPayloads: NewNotificationPayload[] = userNotifs.map(
      (notif) => this.buildPayload(notif),
    );

    return userNotifPayloads;
  }

  /**
   * Creates a new notification in the database and emits it via the notification gateway.
   *
   * @param {NotificationInput} input - The data required to create the notification.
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
    input: NotificationInput,
    client: Prisma.TransactionClient = this.prismaService,
  ): Promise<PopulatedNotification> {
    const { type, statusId } = input;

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
        include: this.getNotificationQueryInclude(),
      });

    this.notificationGateway.emitNewNotification(
      this.buildPayload(newNotification),
    );

    return newNotification;
  }

  /**
   * Deletes an existing notification matching the given input, if it exists, and emits a delete event via the notification gateway.
   *
   * @param {NotificationInput} input - The data used to find the notification to delete.
   * @param {Prisma.TransactionClient} [client=this.prismaService] - Optional Prisma transaction client for transactional operations.
   * @returns {Promise<Notification | null>} The deleted notification if found and deleted, otherwise null.
   * @throws {Error} If statusId is required but not provided for the notification type.
   *
   * @example
   * const deleted = await notificationService.deleteIfExisting({
   *   recipientId: 1,
   *   senderId: 2,
   *   type: 'STATUS_LIKE',
   *   statusId: 123,
   * });
   */
  async deleteIfExisting(
    input: NotificationInput,
    client: Prisma.TransactionClient = this.prismaService,
  ): Promise<Notification | null> {
    const { recipientId, senderId, type, statusId } = input;

    if (type !== NotificationType.USER_FOLLOW && !statusId) {
      throw new Error('statusId is required for this notification type');
    }

    const existingNotification: Notification | null =
      await client.notification.findFirst({
        where: {
          ...input,
        },
      });

    if (!existingNotification) {
      return null;
    }

    const deletedNotification = await client.notification.delete({
      where: {
        id: existingNotification.id,
      },
    });

    this.notificationGateway.emitDeleteNotification(deletedNotification);

    return deletedNotification;
  }
}
