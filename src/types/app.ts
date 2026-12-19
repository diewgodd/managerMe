export type NavView =
  | 'overview'
  | 'calendar'
  | 'missions'
  | 'finance'
  | 'planning'
  | 'analytics'
  | 'smart_search'
  | 'assistant';

export type MissionPriority = 'urgent' | 'high' | 'normal';

export type MissionCategory =
  | 'work'
  | 'health'
  | 'family'
  | 'finance'
  | 'growth';

export interface Mission {
  id: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  durationMinutes: number;
  category: MissionCategory;
  priority: MissionPriority;
  completed: boolean;
  reminderEnabled: boolean;
  createdAt: string;
}

export type TransactionType = 'income' | 'expense';

export type IncomeCategory = 'salary' | 'freelance' | 'investment' | 'other_income';

export type ExpenseCategory =
  | 'food'
  | 'transport'
  | 'housing'
  | 'shopping'
  | 'health_exp'
  | 'entertainment'
  | 'saving_transfer'
  | 'other_expense';

export type TransactionCategory = IncomeCategory | ExpenseCategory;

export type PaymentMethod = 'cash' | 'transfer' | 'credit' | 'wallet';

export interface Transaction {
  id: string;
  type: TransactionType;
  category: TransactionCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  note: string;
  paymentMethod: PaymentMethod;
  createdAt: string;
}

export interface BudgetPlan {
  monthlyIncomeTarget: number;
  monthlySavingsGoal: number;
  categoryLimits: Record<ExpenseCategory, number>;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  color: string;
}

export interface LifeStatsState {
  missions: Mission[];
  transactions: Transaction[];
  budgetPlan: BudgetPlan;
  savingsGoals: SavingsGoal[];
  dismissedAlertIds: string[];
  darkMode: boolean;
}
