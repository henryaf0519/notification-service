import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { BUDGET_CLIENT, BudgetClient } from './budget.client';
import { ListNotificationsQueryDto } from './dto/list-notifications-query.dto';
import { ProcessTransactionEventDto } from './dto/process-transaction-event.dto';
import {
  AlertLevel,
  BudgetPeriod,
  NotificationRecord,
  TransactionEvaluationResult,
} from './notification.entity';
import {
  NOTIFICATION_REPOSITORY,
  NotificationRepository,
} from './notification.repository';

const DEFAULT_WARNING_THRESHOLD = 0.8;

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function resolveWarningThreshold(): number {
  const raw = Number(process.env.ALERT_WARNING_THRESHOLD);
  if (Number.isFinite(raw) && raw > 0 && raw <= 1) {
    return raw;
  }
  return DEFAULT_WARNING_THRESHOLD;
}

@Injectable()
export class NotificationsService {
  private readonly spentByCategoryPeriod = new Map<string, number>();
  private readonly warningThreshold = resolveWarningThreshold();

  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly notificationRepository: NotificationRepository,
    @Inject(BUDGET_CLIENT)
    private readonly budgetClient: BudgetClient,
  ) {}

  async processTransactionEvent(
    dto: ProcessTransactionEventDto,
  ): Promise<TransactionEvaluationResult> {
    const category = dto.category.trim().toLowerCase();
    const period: BudgetPeriod = dto.period ?? 'monthly';
    const trackingKey = `${category}:${period}`;

    const baseSpent =
      dto.previousSpent !== undefined
        ? dto.previousSpent
        : (this.spentByCategoryPeriod.get(trackingKey) ?? 0);
    const totalSpent = roundCurrency(baseSpent + dto.amount);
    this.spentByCategoryPeriod.set(trackingKey, totalSpent);

    const limitAmount =
      dto.budgetLimit !== undefined
        ? dto.budgetLimit
        : ((await this.budgetClient.findByCategoryAndPeriod(category, period))
            ?.limitAmount ?? null);

    if (limitAmount === null) {
      return {
        alertGenerated: false,
        reason: 'no_budget_found',
        notification: null,
        evaluation: {
          category,
          period,
          limitAmount: null,
          totalSpent,
          percentageUsed: null,
        },
      };
    }

    const percentageUsed = roundCurrency((totalSpent / limitAmount) * 100);
    const level = this.determineAlertLevel(totalSpent, limitAmount);

    if (!level) {
      return {
        alertGenerated: false,
        reason: 'below_threshold',
        notification: null,
        evaluation: {
          category,
          period,
          limitAmount,
          totalSpent,
          percentageUsed,
        },
      };
    }

    const notification = await this.notificationRepository.create({
      id: randomUUID(),
      transactionId: dto.transactionId,
      category,
      period,
      level,
      message: this.buildAlertMessage(
        level,
        category,
        period,
        totalSpent,
        limitAmount,
        percentageUsed,
      ),
      limitAmount,
      totalSpent,
      percentageUsed,
      read: false,
      createdAt: new Date(),
    });

    return {
      alertGenerated: true,
      notification,
      evaluation: {
        category,
        period,
        limitAmount,
        totalSpent,
        percentageUsed,
      },
    };
  }

  async findAll(
    query?: ListNotificationsQueryDto,
  ): Promise<NotificationRecord[]> {
    return this.notificationRepository.findAll({
      category: query?.category?.trim().toLowerCase() || undefined,
      level: query?.level,
      read: query?.read,
    });
  }

  async markAsRead(id: string): Promise<NotificationRecord> {
    const updated = await this.notificationRepository.markAsRead(id);
    if (!updated) {
      throw new NotFoundException(`Notification "${id}" not found`);
    }
    return updated;
  }

  private determineAlertLevel(
    totalSpent: number,
    limitAmount: number,
  ): AlertLevel | null {
    if (totalSpent > limitAmount) {
      return 'exceeded';
    }
    if (totalSpent >= roundCurrency(limitAmount * this.warningThreshold)) {
      return 'near_limit';
    }
    return null;
  }

  private buildAlertMessage(
    level: AlertLevel,
    category: string,
    period: BudgetPeriod,
    totalSpent: number,
    limitAmount: number,
    percentageUsed: number,
  ): string {
    if (level === 'exceeded') {
      return `Presupuesto excedido en "${category}" (${period}): ${totalSpent} de ${limitAmount} (${percentageUsed}%).`;
    }
    return `Presupuesto próximo al límite en "${category}" (${period}): ${totalSpent} de ${limitAmount} (${percentageUsed}%).`;
  }
}
