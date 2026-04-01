import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { RedisService } from 'src/redis/redis.service';
import { REDIS_KEYS } from 'src/shared/redis-keys';
import {
  NewNotificationPayload,
  NOTIFICATION_EVENT_NAMES,
  NotificationClientToServerEvents,
  NotificationServerToClientEvents,
} from '@jomkv/keybud-v2-contracts';
import { BaseGateway } from 'src/shared/gateways/base.gateway';
import { Notification, NotificationType } from '@prisma/client';
import { PopulatedNotification } from '../notification.service';

@WebSocketGateway({
  namespace: 'notification',
  cors: { origin: '*', credentials: true },
})
export class NotificationGateway extends BaseGateway {
  @WebSocketServer()
  server: Server<
    NotificationClientToServerEvents,
    NotificationServerToClientEvents
  >;

  constructor(protected readonly redisService: RedisService) {
    super(redisService);
  }

  protected get subscribeEventName(): string {
    return NOTIFICATION_EVENT_NAMES.SUBSCRIBE;
  }

  protected getUserToSocketKey(userId: string): string {
    return REDIS_KEYS.NOTIFICATION.USER_TO_SOCKET(+userId);
  }

  protected getSocketToUserKey(socketId: string): string {
    return REDIS_KEYS.NOTIFICATION.SOCKET_TO_USER(socketId);
  }

  @SubscribeMessage(NOTIFICATION_EVENT_NAMES.SUBSCRIBE)
  async handleSessionRegister(
    @ConnectedSocket() socket: Socket,
    @MessageBody('userId') userId: string,
  ) {
    // Delegate to base class logic
    await this.handleSessionRegisterBase(socket, String(userId));
  }

  async emitNewNotification(
    newNotification: PopulatedNotification,
  ): Promise<boolean> {
    try {
      const payload: NewNotificationPayload = {
        recipientId: newNotification.recipientId,
        type: newNotification.type,
        sender: {
          userId: newNotification.sender.id,
          username: newNotification.sender.username,
          bio: newNotification.sender.bio,
        },
        createdAt: newNotification.createdAt,
      };

      if (
        newNotification.type !== NotificationType.USER_FOLLOW &&
        payload.status
      ) {
        payload.status = {
          id: newNotification.status.id,
          title: newNotification.status.title,
          description: newNotification.status.description,
        };
      }

      const receiverSocket = await this.getSocketByUser(
        String(newNotification.recipientId),
      );

      this.server
        .to(receiverSocket)
        .emit(NOTIFICATION_EVENT_NAMES.NEW_NOTIFICATION, payload);

      return true;
    } catch (error) {
      console.error(
        `Failed to emit notification to user ${newNotification.recipientId}:`,
        error,
      );
      return false;
    }
  }
}
