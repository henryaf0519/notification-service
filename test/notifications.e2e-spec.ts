import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { BUDGET_CLIENT, BudgetClient } from '../src/notifications/budget.client';

describe('Notifications endpoints (e2e)', () => {
  let app: INestApplication;

  const mockBudgetClient: BudgetClient = {
    async findByCategoryAndPeriod(category, period) {
      if (category === 'alimentacion' && period === 'monthly') {
        return {
          id: 'budget-food',
          category: 'alimentacion',
          limitAmount: 500,
          period: 'monthly',
        };
      }
      return null;
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(BUDGET_CLIENT)
      .useValue(mockBudgetClient)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health returns service status', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({
      status: 'ok',
      service: 'notifications-service',
    });
  });

  it('POST /notifications/transaction-events evaluates spending and creates alerts', async () => {
    const belowRes = await request(app.getHttpServer())
      .post('/notifications/transaction-events')
      .send({
        transactionId: 'tx-100',
        category: 'Alimentacion',
        amount: 200,
        period: 'monthly',
      })
      .expect(200);

    expect(belowRes.body.alertGenerated).toBe(false);
    expect(belowRes.body.reason).toBe('below_threshold');
    expect(belowRes.body.notification).toBeNull();

    const exceededRes = await request(app.getHttpServer())
      .post('/notifications/transaction-events')
      .send({
        transactionId: 'tx-101',
        category: 'Alimentacion',
        amount: 350,
        period: 'monthly',
      })
      .expect(200);

    expect(exceededRes.body.alertGenerated).toBe(true);
    expect(exceededRes.body.notification.level).toBe('exceeded');
    expect(exceededRes.body.notification.totalSpent).toBe(550);

    const listRes = await request(app.getHttpServer())
      .get('/notifications')
      .query({ category: 'alimentacion', read: 'false' })
      .expect(200);

    expect(listRes.body).toHaveLength(1);
    const notificationId = listRes.body[0].id;

    const readRes = await request(app.getHttpServer())
      .patch(`/notifications/${notificationId}/read`)
      .expect(200);

    expect(readRes.body.read).toBe(true);
  });

  it('rejects invalid transaction event payloads', async () => {
    await request(app.getHttpServer())
      .post('/notifications/transaction-events')
      .send({
        transactionId: '',
        category: 'alimentacion',
        amount: -10,
        extraField: 'should-fail',
      })
      .expect(400);
  });
});
