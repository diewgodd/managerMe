import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCalendarGrid,
  buildExpenseBreakdown,
  buildYearlySummary,
  formatCurrencyTHB,
  generateTransactionsCsv,
  getBudgetStatus,
  getMissionAlerts,
  getYearProgress,
  projectSavingsPlan,
  toBuddhistYear,
} from './lifeStats';
import type { BudgetPlan, Mission, Transaction } from '../types/app';

test('converts Gregorian year to Thai Buddhist Era year', () => {
  assert.equal(toBuddhistYear(2026), 2569);
  assert.equal(toBuddhistYear(2025), 2568);
});

test('calculates year progress accurately for leap and non-leap years', () => {
  const jan1 = getYearProgress(new Date(2026, 0, 1));
  assert.equal(jan1.dayOfYear, 1);
  assert.equal(jan1.totalDays, 365);
  assert.equal(jan1.daysRemaining, 364);

  const leapDec31 = getYearProgress(new Date(2024, 11, 31));
  assert.equal(leapDec31.totalDays, 366);
  assert.equal(leapDec31.dayOfYear, 366);
  assert.equal(leapDec31.daysRemaining, 0);
  assert.equal(leapDec31.percent, 100);
});

test('classifies overdue, today, and upcoming mission reminders correctly', () => {
  const missions: Mission[] = [
    {
      id: 'm1',
      title: 'Overdue bill',
      description: '',
      date: '2026-12-17',
      time: '09:00',
      durationMinutes: 30,
      category: 'finance',
      priority: 'urgent',
      completed: false,
      reminderEnabled: true,
      createdAt: '',
    },
    {
      id: 'm2',
      title: 'Today standup',
      description: '',
      date: '2026-12-18',
      time: '10:00',
      durationMinutes: 30,
      category: 'work',
      priority: 'high',
      completed: false,
      reminderEnabled: true,
      createdAt: '',
    },
    {
      id: 'm3',
      title: 'Next week checkup',
      description: '',
      date: '2026-12-23',
      time: '14:00',
      durationMinutes: 60,
      category: 'health',
      priority: 'normal',
      completed: false,
      reminderEnabled: true,
      createdAt: '',
    },
    {
      id: 'm4',
      title: 'Already done',
      description: '',
      date: '2026-12-18',
      time: '08:00',
      durationMinutes: 20,
      category: 'work',
      priority: 'normal',
      completed: true,
      reminderEnabled: true,
      createdAt: '',
    },
    {
      id: 'm5',
      title: 'Far future',
      description: '',
      date: '2027-01-10',
      time: '09:00',
      durationMinutes: 45,
      category: 'growth',
      priority: 'normal',
      completed: false,
      reminderEnabled: true,
      createdAt: '',
    },
  ];

  const alerts = getMissionAlerts(missions, new Date(2026, 11, 18), []);
  assert.equal(alerts.overdue.length, 1);
  assert.equal(alerts.today.length, 1);
  assert.equal(alerts.upcoming.length, 1);
  assert.equal(alerts.totalActiveAlerts, 3);
});

test('aggregates monthly income, expense, net savings, and mission completion', () => {
  const txs: Transaction[] = [
    {
      id: 't1',
      type: 'income',
      category: 'salary',
      amount: 50000,
      date: '2026-12-01',
      note: 'Salary',
      paymentMethod: 'transfer',
      createdAt: '',
    },
    {
      id: 't2',
      type: 'expense',
      category: 'food',
      amount: 8000,
      date: '2026-12-05',
      note: 'Food',
      paymentMethod: 'wallet',
      createdAt: '',
    },
  ];
  const missions: Mission[] = [
    {
      id: 'm1',
      title: 'Task A',
      description: '',
      date: '2026-12-03',
      time: '09:00',
      durationMinutes: 90,
      category: 'work',
      priority: 'high',
      completed: true,
      reminderEnabled: true,
      createdAt: '',
    },
    {
      id: 'm2',
      title: 'Task B',
      description: '',
      date: '2026-12-04',
      time: '10:00',
      durationMinutes: 60,
      category: 'growth',
      priority: 'normal',
      completed: false,
      reminderEnabled: true,
      createdAt: '',
    },
  ];

  const summary = buildYearlySummary(2026, txs, missions);
  assert.equal(summary.length, 12);
  assert.equal(summary[11].income, 50000);
  assert.equal(summary[11].expense, 8000);
  assert.equal(summary[11].net, 42000);
  assert.equal(summary[11].completionRate, 50);
  assert.equal(summary[11].focusHours, 1.5);
});

test('computes budget status thresholds and expense breakdown', () => {
  assert.equal(getBudgetStatus(500, 1000).status, 'normal');
  assert.equal(getBudgetStatus(850, 1000).status, 'warning');
  assert.equal(getBudgetStatus(1200, 1000).status, 'exceeded');

  const plan: BudgetPlan = {
    monthlyIncomeTarget: 50000,
    monthlySavingsGoal: 15000,
    categoryLimits: {
      food: 5000,
      transport: 2000,
      housing: 10000,
      shopping: 3000,
      health_exp: 2000,
      entertainment: 2000,
      saving_transfer: 10000,
      other_expense: 1000,
    },
  };
  const txs: Transaction[] = [
    {
      id: '1',
      type: 'expense',
      category: 'food',
      amount: 4200,
      date: '2026-12-10',
      note: '',
      paymentMethod: 'cash',
      createdAt: '',
    },
    {
      id: '2',
      type: 'expense',
      category: 'transport',
      amount: 800,
      date: '2026-12-11',
      note: '',
      paymentMethod: 'wallet',
      createdAt: '',
    },
  ];

  const breakdown = buildExpenseBreakdown(2026, 11, txs, plan);
  assert.equal(breakdown[0].category, 'food');
  assert.equal(breakdown[0].sharePercent, 84);
  assert.equal(breakdown[0].status, 'warning');
  assert.equal(breakdown[1].sharePercent, 16);
});

test('projects savings plan months and formats currency & CSV safely', () => {
  const proj = projectSavingsPlan(100000, 25000, 10000);
  assert.equal(proj.remaining, 75000);
  assert.equal(proj.monthsNeeded, 8);

  const done = projectSavingsPlan(10000, 15000, 1000);
  assert.equal(done.monthsNeeded, 0);

  assert.equal(formatCurrencyTHB(12500, true), '+฿12,500');
  assert.equal(formatCurrencyTHB(-450), '-฿450');

  const csv = generateTransactionsCsv([
    {
      id: '1',
      type: 'expense',
      category: 'food',
      amount: 120,
      date: '2026-12-18',
      note: 'ข้าว, น้ำ',
      paymentMethod: 'cash',
      createdAt: '',
    },
  ]);
  assert.match(csv, /"ข้าว, น้ำ"/);
  assert.match(csv, /-120/);
});

test('builds complete 7-column calendar grid', () => {
  const cells = buildCalendarGrid(2026, 11);
  assert.equal(cells.length % 7, 0);
  const actualDays = cells.filter(Boolean).length;
  assert.equal(actualDays, 31);
});
