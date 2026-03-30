import { OnGatewayDisconnect } from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { RedisService } from 'src/redis/redis.service';

export abstract class BaseGateway implements OnGatewayDisconnect {
  /**
   * Each gateway must provide its subscribe event name.
   */
  protected abstract get subscribeEventName(): string;
  constructor(protected readonly redisService: RedisService) {}

  protected abstract getUserToSocketKey(userId: string): string;
  protected abstract getSocketToUserKey(socketId: string): string;

  /**
   * Get a userId by socketId.
   *
   * @param {string} socketId
   * @returns {Promise<string | null>} userId
   */
  protected async getUserBySocket(socketId: string): Promise<string | null> {
    try {
      return this.redisService.get(this.getSocketToUserKey(socketId));
    } catch (error) {
      console.error('Failed to get user by socket ID:', error);
      return null;
    }
  }

  /**
   * Get a socketId by userId.
   *
   * @param {string} userId
   * @returns {Promise<string | null>} socketId
   */
  protected async getSocketByUser(userId: string): Promise<string | null> {
    try {
      return await this.redisService.get(this.getUserToSocketKey(userId));
    } catch (error) {
      console.error('Failed to get socket by user ID:', error);
      return null;
    }
  }

  /**
   * Get multiple socketIds by multiple userIds.
   *
   * @param {string[]} userIds
   * @returns {Promise<string[]>} socketId
   */
  protected async getSocketsByUsers(userIds: string[]): Promise<string[]> {
    try {
      return (
        await this.redisService.getMany(
          userIds.map((id) => this.getUserToSocketKey(id)),
        )
      ).filter((socketId) => socketId !== null);
    } catch (error) {
      console.error('Failed to get socket by user ID:', error);
      return [];
    }
  }

  /**
   * Cleans up session mappings from Redis.
   *
   * @param {string} userId - The user ID to clean up
   * @param {string} socketId - The socket ID to clean up
   */
  protected async cleanupSession(
    userId: string,
    socketId: string,
  ): Promise<void> {
    try {
      await this.redisService.delete(this.getUserToSocketKey(userId));
      await this.redisService.delete(this.getSocketToUserKey(socketId));
      console.info(`Session cleanup completed: ${userId}`);
    } catch (error) {
      console.error('Failed to cleanup session:', error);
    }
  }

  public async handleDisconnect(socket: Socket) {
    const userId: string | null = await this.getUserBySocket(socket.id);

    if (userId) {
      await this.cleanupSession(userId, socket.id);
    }
  }

  /**
   * Handles session registration for a socket and userId.
   * Should be called by subclass's decorated method.
   */
  protected async handleSessionRegisterBase(socket: Socket, userId: string) {
    // User -> Socket
    await this.redisService.set(this.getUserToSocketKey(userId), socket.id);

    // Socket - User
    await this.redisService.set(this.getSocketToUserKey(socket.id), userId);

    console.info(`Session Started: ${userId}`);
  }
}
