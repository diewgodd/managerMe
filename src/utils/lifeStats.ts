import type {
  BudgetPlan,
  ExpenseCategory,
  Mission,
  Transaction,
} from '../types/app';
import {
  ALL_TRANSACTION_CATEGORIES,
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  THAI_MONTHS_FULL,
  THAI_MONTHS_SHORT,
  THAI_WEEKDAYS_FULL,
} from './constants';

export interface YearProgressInfo {
  yearCE: number;
  yearBE: number;
  dayOfYear: number;
  totalDays: number;
  daysRemaining: number;
  percent: number;
}

export interface MonthlySummaryPoint {
  monthIndex: number; // 0-11
  monthShort: string;
  monthFull: string;
  income: number;
  expense: number;
  net: number;
  missionsTotal: number;
  missionsCompleted: number;
  completionRate: number;
  focusHours: number;
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  label: string;
  amount: number;
  color: string;
  sharePercent: number;
  limit: number;
  usagePercent: number;
  status: 'normal' | 'warning' | 'exceeded';
  statusLabel: string;
}

export interface MissionAlerts {
  overdue: Mission[];
  today: Mission[];
  upcoming: Mission[]; // next 7 days excluding today
  totalActiveAlerts: number;
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function toBuddhistYear(yearCE: number): number {
  return yearCE + 543;
}

export function isLeapYear(yearCE: number): boolean {
  return (yearCE % 4 === 0 && yearCE % 100 !== 0) || yearCE % 400 === 0;
}

export function formatThaiDateFull(date: Date): string {
  const weekday = THAI_WEEKDAYS_FULL[date.getDay()];
  const day = date.getDate();
  const month = THAI_MONTHS_FULL[date.getMonth()];
  const yearBE = toBuddhistYear(date.getFullYear());
  return `${weekday}ที่ ${day} ${month} พ.ศ. ${yearBE}`;
}

export function formatThaiDateShort(isoDate: string): string {
  const date = parseISODate(isoDate);
  return `${date.getDate()} ${THAI_MONTHS_SHORT[date.getMonth()]} ${toBuddhistYear(
    date.getFullYear(),
  )}`;
}

export function formatCurrencyTHB(amount: number, showSign = false): string {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(abs);
  if (amount < 0) return `-฿${formatted}`;
  if (showSign && amount > 0) return `+฿${formatted}`;
  return `฿${formatted}`;
}

export function getYearProgress(date: Date): YearProgressInfo {
  const yearCE = date.getFullYear();
  const totalDays = isLeapYear(yearCE) ? 366 : 365;
  const startOfYear = new Date(yearCE, 0, 1);
  const currentDayStart = new Date(yearCE, date.getMonth(), date.getDate());
  const diffMs = currentDayStart.getTime() - startOfYear.getTime();
  const dayOfYear = Math.floor(diffMs / 86_400_000) + 1;
  const daysRemaining = Math.max(0, totalDays - dayOfYear);
  const percent = Math.min(100, Math.round((dayOfYear / totalDays) * 1000) / 10);

  return {
    yearCE,
    yearBE: toBuddhistYear(yearCE),
    dayOfYear,
    totalDays,
    daysRemaining,
    percent,
  };
}

export function getMissionAlerts(
  missions: Mission[],
  todayDate: Date,
  dismissedIds: string[] = [],
): MissionAlerts {
  const todayISO = toISODate(todayDate);
  const todayStart = parseISODate(todayISO).getTime();
  const sevenDaysMs = 7 * 86_400_000;
  const dismissedSet = new Set(dismissedIds);

  const overdue: Mission[] = [];
  const today: Mission[] = [];
  const upcoming: Mission[] = [];

  for (const mission of missions) {
    if (mission.completed || !mission.reminderEnabled || dismissedSet.has(mission.id)) {
      continue;
    }
    const missionMs = parseISODate(mission.date).getTime();
    const diff = missionMs - todayStart;
    if (diff < 0) {
      overdue.push(mission);
    } else if (diff === 0) {
      today.push(mission);
    } else if (diff <= sevenDaysMs) {
      upcoming.push(mission);
    }
  }

  const byDateTime = (a: Mission, b: Mission) => {
    const cmp = a.date.localeCompare(b.date);
    return cmp !== 0 ? cmp : a.time.localeCompare(b.time);
  };

  overdue.sort(byDateTime);
  today.sort(byDateTime);
  upcoming.sort(byDateTime);

  return {
    overdue,
    today,
    upcoming,
    totalActiveAlerts: overdue.length + today.length + upcoming.length,
  };
}

export function buildYearlySummary(
  yearCE: number,
  transactions: Transaction[],
  missions: Mission[],
): MonthlySummaryPoint[] {
  const points: MonthlySummaryPoint[] = Array.from({ length: 12 }, (_, idx) => ({
    monthIndex: idx,
    monthShort: THAI_MONTHS_SHORT[idx],
    monthFull: THAI_MONTHS_FULL[idx],
    income: 0,
    expense: 0,
    net: 0,
    missionsTotal: 0,
    missionsCompleted: 0,
    completionRate: 0,
    focusHours: 0,
  }));

  for (const tx of transactions) {
    const d = parseISODate(tx.date);
    if (d.getFullYear() !== yearCE) continue;
    const point = points[d.getMonth()];
    if (tx.type === 'income') {
      point.income += tx.amount;
    } else {
      point.expense += tx.amount;
    }
  }

  for (const m of missions) {
    const d = parseISODate(m.date);
    if (d.getFullYear() !== yearCE) continue;
    const point = points[d.getMonth()];
    point.missionsTotal += 1;
    if (m.completed) {
      point.missionsCompleted += 1;
      point.focusHours += m.durationMinutes / 60;
    }
  }

  for (const point of points) {
    point.net = point.income - point.expense;
    point.completionRate =
      point.missionsTotal > 0
        ? Math.round((point.missionsCompleted / point.missionsTotal) * 100)
        : 0;
    point.focusHours = Math.round(point.focusHours * 10) / 10;
  }

  return points;
}

export function getBudgetStatus(
  spent: number,
  limit: number,
): { status: 'normal' | 'warning' | 'exceeded'; statusLabel: string; usagePercent: number } {
  if (limit <= 0) {
    return {
      status: spent > 0 ? 'exceeded' : 'normal',
      statusLabel: spent > 0 ? 'เกินงบ' : 'ยังไม่ได้ตั้งงบ',
      usagePercent: spent > 0 ? 100 : 0,
    };
  }
  const usagePercent = Math.round((spent / limit) * 100);
  if (spent > limit) {
    return { status: 'exceeded', statusLabel: 'เกินงบ', usagePercent };
  }
  if (usagePercent >= 80) {
    return { status: 'warning', statusLabel: 'ใกล้เต็มงบ', usagePercent };
  }
  return { status: 'normal', statusLabel: 'อยู่ในงบ', usagePercent };
}

export function buildExpenseBreakdown(
  yearCE: number,
  monthIndex: number,
  transactions: Transaction[],
  budgetPlan: BudgetPlan,
): CategoryBreakdownItem[] {
  const totals: Partial<Record<ExpenseCategory, number>> = {};
  let totalExpense = 0;

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    const d = parseISODate(tx.date);
    if (d.getFullYear() !== yearCE || d.getMonth() !== monthIndex) continue;
    const cat = tx.category as ExpenseCategory;
    totals[cat] = (totals[cat] ?? 0) + tx.amount;
    totalExpense += tx.amount;
  }

  const categories = Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[];
  return categories
    .map((category) => {
      const amount = totals[category] ?? 0;
      const limit = budgetPlan.categoryLimits[category] ?? 0;
      const { status, statusLabel, usagePercent } = getBudgetStatus(amount, limit);
      return {
        category,
        label: EXPENSE_CATEGORIES[category].label,
        amount,
        color: EXPENSE_CATEGORIES[category].color,
        sharePercent: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
        limit,
        usagePercent,
        status,
        statusLabel,
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

export function projectSavingsPlan(
  targetAmount: number,
  currentAmount: number,
  monthlyContribution: number,
): { remaining: number; monthsNeeded: number | null; estimatedDateLabel: string } {
  const remaining = Math.max(0, targetAmount - currentAmount);
  if (remaining === 0) {
    return { remaining: 0, monthsNeeded: 0, estimatedDateLabel: 'ถึงเป้าหมายแล้ว' };
  }
  if (monthlyContribution <= 0) {
    return {
      remaining,
      monthsNeeded: null,
      estimatedDateLabel: 'กรุณาระบุยอดออมต่อเดือน',
    };
  }
  const monthsNeeded = Math.ceil(remaining / monthlyContribution);
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + monthsNeeded, 1);
  return {
    remaining,
    monthsNeeded,
    estimatedDateLabel: `${THAI_MONTHS_FULL[target.getMonth()]} พ.ศ. ${toBuddhistYear(
      target.getFullYear(),
    )}`,
  };
}

export function buildCalendarGrid(yearCE: number, monthIndex: number): Array<Date | null> {
  const firstDay = new Date(yearCE, monthIndex, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(yearCE, monthIndex + 1, 0).getDate();

  const cells: Array<Date | null> = [];
  for (let i = 0; i < startWeekday; i += 1) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(new Date(yearCE, monthIndex, d));
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateTransactionsCsv(transactions: Transaction[]): string {
  const header = ['วันที่', 'ประเภท', 'หมวดหมู่', 'จำนวนเงิน (บาท)', 'ช่องทาง', 'บันทึก'];
  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date));
  const rows = sorted.map((tx) => [
    tx.date,
    tx.type === 'income' ? 'รายรับ' : 'รายจ่าย',
    ALL_TRANSACTION_CATEGORIES[tx.category]?.label ?? tx.category,
    tx.type === 'income' ? tx.amount : -tx.amount,
    PAYMENT_METHODS[tx.paymentMethod] ?? tx.paymentMethod,
    tx.note,
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
