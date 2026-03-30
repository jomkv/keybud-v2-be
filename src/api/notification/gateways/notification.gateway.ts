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
  NOTIFICATION_EVENT_NAMES,
  NotificationClientToServerEvents,
  NotificationServerToClientEvents,
} from '@jomkv/keybud-v2-contracts';
import { BaseGateway } from 'src/shared/gateways/base.gateway';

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
}
