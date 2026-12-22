import { Controller, Get, Module } from '@nestjs/common';
import { NotificationsModule } from './notifications/notifications.module';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok', service: 'notifications-service' };
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [HealthController],
})
export class AppModule {}
