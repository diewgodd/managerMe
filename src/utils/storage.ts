import { createSeedState } from '../data/seedData';
import type { LifeStatsState } from '../types/app';

const GUEST_STORAGE_KEY = 'chivit_life_finance_state_v1';
const USER_KEY_PREFIX = 'chivit_life_finance_state_u_';
const NOTIF_PREF_KEY = 'chivit_browser_notif_enabled_v1';

function resolveKey(userUid?: string | null): string {
  return userUid ? `${USER_KEY_PREFIX}${userUid}` : GUEST_STORAGE_KEY;
}

export function loadAppState(userUid?: string | null): LifeStatsState {
  if (typeof window === 'undefined') {
    return createSeedState();
  }
  try {
    const raw = window.localStorage.getItem(resolveKey(userUid));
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

export function saveAppState(state: LifeStatsState, userUid?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(resolveKey(userUid), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function clearAppState(userUid?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(resolveKey(userUid));
  } catch {
    // Ignore storage errors
  }
}

export function loadBrowserNotifPref(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(NOTIF_PREF_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveBrowserNotifPref(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTIF_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}
