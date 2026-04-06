import { Module } from '@nestjs/common';
import { NotificationService } from './notification.service';
import { PrismaModule } from 'src/prisma/prisma.module';
import { RedisModule } from 'src/redis/redis.module';
import { NotificationGateway } from './gateways/notification.gateway';
import { NotificationController } from './notification.controller';
import { RequestModule } from 'src/request/request.module';

@Module({
  imports: [PrismaModule, RedisModule, RequestModule],
  providers: [NotificationService, NotificationGateway],
  exports: [NotificationService],
  controllers: [NotificationController],
})
export class NotificationModule {}
