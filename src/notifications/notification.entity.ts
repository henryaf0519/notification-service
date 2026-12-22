export const ALERT_LEVELS = ['near_limit', 'exceeded'] as const;

export type AlertLevel = (typeof ALERT_LEVELS)[number];

export const BUDGET_PERIODS = ['weekly', 'monthly', 'yearly'] as const;

export type BudgetPeriod = (typeof BUDGET_PERIODS)[number];

export interface NotificationRecord {
  id: string;
  transactionId: string;
  category: string;
  period: BudgetPeriod;
  level: AlertLevel;
  message: string;
  limitAmount: number;
  totalSpent: number;
  percentageUsed: number;
  read: boolean;
  createdAt: Date;
}

export interface TransactionEvaluationSummary {
  category: string;
  period: BudgetPeriod;
  limitAmount: number | null;
  totalSpent: number;
  percentageUsed: number | null;
}

export interface TransactionEvaluationResult {
  alertGenerated: boolean;
  reason?: 'below_threshold' | 'no_budget_found';
  notification: NotificationRecord | null;
  evaluation: TransactionEvaluationSummary;
}
