import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Message } from '@prisma/client';
import { Server, Socket } from 'socket.io';
import { RedisService } from 'src/redis/redis.service';
import { REDIS_KEYS } from 'src/shared/redis-keys';
import {
  MESSAGE_EVENT_NAMES,
  MessageClientToServerEvents,
  MessageServerToClientEvents,
} from '@jomkv/keybud-v2-contracts';
import { BaseGateway } from 'src/shared/gateways/base.gateway';

@WebSocketGateway({
  namespace: 'message',
  cors: { origin: '*', credentials: true },
})
export class MessageGateway extends BaseGateway {
  constructor(protected readonly redisService: RedisService) {
    super(redisService);
  }

  @WebSocketServer()
  server: Server<MessageClientToServerEvents, MessageServerToClientEvents>;

  protected get subscribeEventName(): string {
    return MESSAGE_EVENT_NAMES.SUBSCRIBE;
  }

  protected getUserToSocketKey(userId: string): string {
    return REDIS_KEYS.MESSAGE.USER_TO_SOCKET(+userId);
  }

  protected getSocketToUserKey(socketId: string): string {
    return REDIS_KEYS.MESSAGE.SOCKET_TO_USER(socketId);
  }

  @SubscribeMessage(MESSAGE_EVENT_NAMES.SUBSCRIBE)
  async handleSessionRegister(
    @ConnectedSocket() socket: Socket,
    @MessageBody('userId') userId: string,
  ) {
    // Delegate to base class logic
    await this.handleSessionRegisterBase(socket, String(userId));
  }

  /**
   * Emit a new message to given users' sockets
   *
   * @param {Message} newMessage - New message to be emitted to members
   * @param {number[]} userIds - IDs of users to receive message
   * @returns {Promise<boolean>} True if message was sent successfully
   */
  public async emitNewMessageToUsers(
    newMessage: Message,
    userIds: number[],
  ): Promise<boolean> {
    try {
      const userIdStrings: string[] = userIds.map((id) => String(id));

      const socketIds: string[] = await this.getSocketsByUsers(userIdStrings);

      this.server
        .to(socketIds)
        .emit(MESSAGE_EVENT_NAMES.NEW_MESSAGE, newMessage);

      return true;
    } catch (error) {
      console.error(`Failed to emit to users ${newMessage.id}:`, error);
      return false;
    }
  }
}
