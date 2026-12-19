import { createSeedState } from '../data/seedData';
import type { LifeStatsState } from '../types/app';

const STORAGE_KEY = 'chivit_life_finance_state_v1';

export function loadAppState(): LifeStatsState {
  if (typeof window === 'undefined') {
    return createSeedState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSeedState();
    }
    const parsed = JSON.parse(raw) as Partial<LifeStatsState>;
    const seed = createSeedState();
    return {
      missions: Array.isArray(parsed.missions) ? parsed.missions : seed.missions,
      transactions: Array.isArray(parsed.transactions)
        ? parsed.transactions
        : seed.transactions,
      budgetPlan: parsed.budgetPlan?.categoryLimits
        ? {
            monthlyIncomeTarget:
              Number(parsed.budgetPlan.monthlyIncomeTarget) ||
              seed.budgetPlan.monthlyIncomeTarget,
            monthlySavingsGoal:
              Number(parsed.budgetPlan.monthlySavingsGoal) ||
              seed.budgetPlan.monthlySavingsGoal,
            categoryLimits: {
              ...seed.budgetPlan.categoryLimits,
              ...parsed.budgetPlan.categoryLimits,
            },
          }
        : seed.budgetPlan,
      savingsGoals: Array.isArray(parsed.savingsGoals)
        ? parsed.savingsGoals
        : seed.savingsGoals,
      dismissedAlertIds: Array.isArray(parsed.dismissedAlertIds)
        ? parsed.dismissedAlertIds
        : [],
      darkMode: Boolean(parsed.darkMode),
    };
  } catch {
    return createSeedState();
  }
}

export function saveAppState(state: LifeStatsState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function clearAppState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
