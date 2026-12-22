import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { BudgetPeriod } from './notification.entity';

export const BUDGET_CLIENT = Symbol('BUDGET_CLIENT');

export interface BudgetInfo {
  id?: string;
  category: string;
  limitAmount: number;
  period: BudgetPeriod;
}

export interface BudgetClient {
  findByCategoryAndPeriod(
    category: string,
    period: BudgetPeriod,
  ): Promise<BudgetInfo | null>;
}

@Injectable()
export class HttpBudgetClient implements BudgetClient {
  private readonly baseUrl: string;

  constructor() {
    this.baseUrl = (
      process.env.BUDGETS_SERVICE_URL || 'http://localhost:3003'
    ).replace(/\/+$/, '');
  }

  async findByCategoryAndPeriod(
    category: string,
    period: BudgetPeriod,
  ): Promise<BudgetInfo | null> {
    const params = new URLSearchParams({
      category: category.trim().toLowerCase(),
      period,
    });

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/budgets?${params.toString()}`);
    } catch {
      throw new ServiceUnavailableException(
        'budgets-service is unreachable while evaluating transaction event',
      );
    }

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new ServiceUnavailableException(
        `budgets-service returned status ${response.status}`,
      );
    }

    const budgets = (await response.json()) as BudgetInfo[];
    return budgets.length > 0 ? budgets[0] : null;
  }
}
