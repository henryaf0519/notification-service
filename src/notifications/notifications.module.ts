import { Module } from '@nestjs/common';
import { BUDGET_CLIENT, HttpBudgetClient } from './budget.client';
import {
  InMemoryNotificationRepository,
  NOTIFICATION_REPOSITORY,
} from './notification.repository';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  controllers: [NotificationsController],
  providers: [
    {
      provide: NOTIFICATION_REPOSITORY,
      useClass: InMemoryNotificationRepository,
    },
    {
      provide: BUDGET_CLIENT,
      useClass: HttpBudgetClient,
    },
    NotificationsService,
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
