import { NotFoundException } from '@nestjs/common';
import { BudgetClient, BudgetInfo } from './budget.client';
import { BudgetPeriod } from './notification.entity';
import { InMemoryNotificationRepository } from './notification.repository';
import { NotificationsService } from './notifications.service';

class StubBudgetClient implements BudgetClient {
  constructor(private readonly budgets: BudgetInfo[] = []) {}

  async findByCategoryAndPeriod(
    category: string,
    period: BudgetPeriod,
  ): Promise<BudgetInfo | null> {
    const normalized = category.trim().toLowerCase();
    return (
      this.budgets.find(
        (b) =>
          b.category.trim().toLowerCase() === normalized &&
          b.period === period,
      ) ?? null
    );
  }
}

describe('NotificationsService', () => {
  let service: NotificationsService;

  beforeEach(() => {
    const budgetClient = new StubBudgetClient([
      { id: 'b-1', category: 'alimentacion', limitAmount: 500, period: 'monthly' },
      { id: 'b-2', category: 'transporte', limitAmount: 100, period: 'weekly' },
    ]);
    service = new NotificationsService(
      new InMemoryNotificationRepository(),
      budgetClient,
    );
  });

  it('does not generate an alert when spending is below the warning threshold', async () => {
    const result = await service.processTransactionEvent({
      transactionId: 'tx-1',
      category: '  Alimentacion ',
      amount: 200,
      period: 'monthly',
    });

    expect(result.alertGenerated).toBe(false);
    expect(result.reason).toBe('below_threshold');
    expect(result.notification).toBeNull();
    expect(result.evaluation).toEqual({
      category: 'alimentacion',
      period: 'monthly',
      limitAmount: 500,
      totalSpent: 200,
      percentageUsed: 40,
    });
    expect(await service.findAll()).toHaveLength(0);
  });

  it('generates a near_limit alert when accumulated spending reaches 80%', async () => {
    await service.processTransactionEvent({
      transactionId: 'tx-1',
      category: 'alimentacion',
      amount: 250,
      period: 'monthly',
    });

    const second = await service.processTransactionEvent({
      transactionId: 'tx-2',
      category: 'alimentacion',
      amount: 150,
      period: 'monthly',
    });

    expect(second.alertGenerated).toBe(true);
    expect(second.notification?.level).toBe('near_limit');
    expect(second.notification?.totalSpent).toBe(400);
    expect(second.notification?.percentageUsed).toBe(80);
    expect(second.notification?.read).toBe(false);
  });

  it('generates an exceeded alert when spending surpasses the budget limit', async () => {
    const result = await service.processTransactionEvent({
      transactionId: 'tx-3',
      category: 'transporte',
      amount: 45,
      previousSpent: 75,
      period: 'weekly',
    });

    expect(result.alertGenerated).toBe(true);
    expect(result.notification?.level).toBe('exceeded');
    expect(result.notification?.totalSpent).toBe(120);
    expect(result.notification?.limitAmount).toBe(100);
    expect(result.notification?.percentageUsed).toBe(120);
  });

  it('returns no_budget_found when no matching budget exists', async () => {
    const result = await service.processTransactionEvent({
      transactionId: 'tx-4',
      category: 'entretenimiento',
      amount: 90,
      period: 'monthly',
    });

    expect(result.alertGenerated).toBe(false);
    expect(result.reason).toBe('no_budget_found');
    expect(result.notification).toBeNull();
    expect(result.evaluation.limitAmount).toBeNull();
  });

  it('uses budgetLimit from event payload when provided', async () => {
    const result = await service.processTransactionEvent({
      transactionId: 'tx-5',
      category: 'salud',
      amount: 95,
      budgetLimit: 100,
    });

    expect(result.alertGenerated).toBe(true);
    expect(result.notification?.level).toBe('near_limit');
    expect(result.notification?.period).toBe('monthly');
  });

  it('filters notifications and marks them as read', async () => {
    const first = await service.processTransactionEvent({
      transactionId: 'tx-6',
      category: 'alimentacion',
      amount: 450,
      period: 'monthly',
    });
    await service.processTransactionEvent({
      transactionId: 'tx-7',
      category: 'transporte',
      amount: 130,
      period: 'weekly',
    });

    const exceeded = await service.findAll({ level: 'exceeded' });
    expect(exceeded).toHaveLength(1);
    expect(exceeded[0].category).toBe('transporte');

    const updated = await service.markAsRead(first.notification!.id);
    expect(updated.read).toBe(true);

    const unread = await service.findAll({ read: false });
    expect(unread).toHaveLength(1);
    expect(unread[0].category).toBe('transporte');

    await expect(service.markAsRead('non-existent')).rejects.toThrow(
      NotFoundException,
    );
  });
});
