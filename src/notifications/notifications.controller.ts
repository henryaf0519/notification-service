import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ListNotificationsQueryDto } from './dto/list-notifications-query.dto';
import { ProcessTransactionEventDto } from './dto/process-transaction-event.dto';
import {
  NotificationRecord,
  TransactionEvaluationResult,
} from './notification.entity';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Post('transaction-events')
  @HttpCode(HttpStatus.OK)
  processTransactionEvent(
    @Body() dto: ProcessTransactionEventDto,
  ): Promise<TransactionEvaluationResult> {
    return this.notificationsService.processTransactionEvent(dto);
  }

  @Get()
  findAll(
    @Query() query: ListNotificationsQueryDto,
  ): Promise<NotificationRecord[]> {
    return this.notificationsService.findAll(query);
  }

  @Patch(':id/read')
  markAsRead(@Param('id') id: string): Promise<NotificationRecord> {
    return this.notificationsService.markAsRead(id);
  }
}
