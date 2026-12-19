import { useState } from 'react';
import { Calculator, PiggyBank, Plus, Trash2 } from 'lucide-react';
import type { BudgetPlan, ExpenseCategory, SavingsGoal, Transaction } from '../types/app';
import { EXPENSE_CATEGORIES, THAI_MONTHS_FULL } from '../utils/constants';
import {
  buildExpenseBreakdown,
  formatCurrencyTHB,
  formatThaiDateShort,
  projectSavingsPlan,
  toISODate,
} from '../utils/lifeStats';

interface PlanningViewProps {
  today: Date;
  transactions: Transaction[];
  budgetPlan: BudgetPlan;
  savingsGoals: SavingsGoal[];
  onUpdateBudgetPlan: (next: BudgetPlan) => void;
  onAddSavingsGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
  onContributeGoal: (id: string, amount: number) => void;
  onDeleteGoal: (id: string) => void;
}

const GOAL_COLORS = ['#059669', '#4F46E5', '#D97706', '#E11D48', '#0284C7', '#7C3AED'];

export function PlanningView({
  today,
  transactions,
  budgetPlan,
  savingsGoals,
  onUpdateBudgetPlan,
  onAddSavingsGoal,
  onContributeGoal,
  onDeleteGoal,
}: PlanningViewProps) {
  const yearCE = today.getFullYear();
  const monthIdx = today.getMonth();

  const breakdown = buildExpenseBreakdown(yearCE, monthIdx, transactions, budgetPlan);
  const totalBudget = (Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[]).reduce(
    (sum, k) => sum + (budgetPlan.categoryLimits[k] ?? 0),
    0,
  );
  const totalSpent = breakdown.reduce((sum, item) => sum + item.amount, 0);

  // Add new savings goal form
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('0');
  const [goalDate, setGoalDate] = useState(
    toISODate(new Date(yearCE + 1, monthIdx, today.getDate())),
  );
  const [goalError, setGoalError] = useState('');
  const [showGoalForm, setShowGoalForm] = useState(false);

  // Quick deposit inputs per goal
  const [depositDrafts, setDepositDrafts] = useState<Record<string, string>>({});

  // Interactive Savings Calculator
  const [calcTarget, setCalcTarget] = useState('100000');
  const [calcCurrent, setCalcCurrent] = useState('20000');
  const [calcMonthly, setCalcMonthly] = useState('8000');
  const calcResult = projectSavingsPlan(
    Math.max(0, Number(calcTarget) || 0),
    Math.max(0, Number(calcCurrent) || 0),
    Math.max(0, Number(calcMonthly) || 0),
  );

  const handleCategoryLimitChange = (category: ExpenseCategory, rawValue: string) => {
    const val = Math.max(0, Number(rawValue) || 0);
    onUpdateBudgetPlan({
      ...budgetPlan,
      categoryLimits: {
        ...budgetPlan.categoryLimits,
        [category]: val,
      },
    });
  };

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = goalName.trim();
    const targetNum = Number(goalTarget);
    const currentNum = Number(goalCurrent) || 0;
    if (!trimmed) {
      setGoalError('กรุณากรอกชื่อเป้าหมายการออม');
      return;
    }
    if (!Number.isFinite(targetNum) || targetNum <= 0) {
      setGoalError('กรุณาระบุยอดเป้าหมายมากกว่า 0 บาท');
      return;
    }
    onAddSavingsGoal({
      name: trimmed,
      targetAmount: targetNum,
      currentAmount: Math.max(0, currentNum),
      targetDate: goalDate,
      color: GOAL_COLORS[savingsGoals.length % GOAL_COLORS.length],
    });
    setGoalName('');
    setGoalTarget('');
    setGoalCurrent('0');
    setGoalError('');
    setShowGoalForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Financial Targets */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          เป้าหมายการเงินประจำเดือน{THAI_MONTHS_FULL[monthIdx]}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          ปรับตั้งเป้าหมายรายรับและยอดออมต่อเดือน ตัวเลขจะอัปเดตทันทีในหน้าภาพรวม
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label
              htmlFor="income-target"
              className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              เป้าหมายรายรับต่อเดือน (บาท)
            </label>
            <input
              id="income-target"
              type="number"
              min="0"
              step="1000"
              value={budgetPlan.monthlyIncomeTarget}
              onChange={(e) =>
                onUpdateBudgetPlan({
                  ...budgetPlan,
                  monthlyIncomeTarget: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="savings-goal"
              className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              เป้าหมายการออมต่อเดือน (บาท)
            </label>
            <input
              id="savings-goal"
              type="number"
              min="0"
              step="500"
              value={budgetPlan.monthlySavingsGoal}
              onChange={(e) =>
                onUpdateBudgetPlan({
                  ...budgetPlan,
                  monthlySavingsGoal: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-semibold text-emerald-700 tabular-nums focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-400"
            />
          </div>

          <div className="rounded-xl bg-indigo-50 p-3.5 dark:bg-indigo-500/10">
            <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
              งบรายจ่ายรวมทุกหมวดที่ตั้งไว้
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-indigo-900 tabular-nums dark:text-indigo-100">
              {formatCurrencyTHB(totalBudget)}
            </p>
            <p className="mt-0.5 text-xs text-indigo-700/80 tabular-nums dark:text-indigo-300/80">
              ใช้ไปแล้ว {formatCurrencyTHB(totalSpent)} (
              {totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0}%)
            </p>
          </div>
        </div>
      </section>

      {/* Budget Limits per Category */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            แผนงบประมาณรายจ่ายแยกตามหมวดหมู่
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ระบบจะแจ้งเตือนสถานะ อยู่ในงบ / ใกล้เต็มงบ (≥80%) / เกินงบ โดยอัตโนมัติ
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {breakdown.map((item) => {
            const isSavingGoal = item.category === 'saving_transfer';
            const barColor = isSavingGoal
              ? 'bg-teal-500'
              : item.status === 'exceeded'
              ? 'bg-rose-500'
              : item.status === 'warning'
              ? 'bg-amber-500'
              : 'bg-emerald-500';
            const statusTextClass = isSavingGoal
              ? 'text-teal-600 dark:text-teal-400'
              : item.status === 'exceeded'
              ? 'text-rose-600 dark:text-rose-400'
              : item.status === 'warning'
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-emerald-600 dark:text-emerald-400';
            const displayStatus = isSavingGoal
              ? `ออมแล้ว ${item.usagePercent}%`
              : `${item.statusLabel} (${item.usagePercent}%)`;

            return (
              <div
                key={item.category}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {item.label}
                    </span>
                  </div>
                  <span className={`shrink-0 text-xs font-semibold ${statusTextClass}`}>
                    {displayStatus}
                  </span>
                </div>

                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${Math.min(100, item.usagePercent)}%` }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="font-mono text-xs text-slate-600 tabular-nums dark:text-slate-300">
                    ใช้ไป {formatCurrencyTHB(item.amount)}
                  </span>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor={`limit-${item.category}`}
                      className="text-xs text-slate-500 dark:text-slate-400"
                    >
                      งบสูงสุด
                    </label>
                    <input
                      id={`limit-${item.category}`}
                      type="number"
                      min="0"
                      step="500"
                      value={item.limit}
                      onChange={(e) => handleCategoryLimitChange(item.category, e.target.value)}
                      className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Row: Savings Goals & Quick Calculator */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-[#111A2E]">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PiggyBank className="h-5 w-5 text-emerald-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                เป้าหมายเงินออมระยะยาว
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowGoalForm((v) => !v)}
              className="flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>เพิ่มเป้าหมาย</span>
            </button>
          </div>

          {showGoalForm && (
            <form
              onSubmit={handleCreateGoal}
              className="mb-5 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="goal-name" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    ชื่อเป้าหมาย *
                  </label>
                  <input
                    id="goal-name"
                    type="text"
                    value={goalName}
                    onChange={(e) => setGoalName(e.target.value)}
                    placeholder="เช่น ซื้อบ้าน, ทุนการศึกษา"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="goal-date" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    วันที่ต้องการบรรลุเป้า
                  </label>
                  <input
                    id="goal-date"
                    type="date"
                    value={goalDate}
                    onChange={(e) => setGoalDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="goal-target" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    ยอดเป้าหมาย (บาท) *
                  </label>
                  <input
                    id="goal-target"
                    type="number"
                    min="1"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="goal-current" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    ยอดเริ่มต้นที่มีอยู่แล้ว (บาท)
                  </label>
                  <input
                    id="goal-current"
                    type="number"
                    min="0"
                    value={goalCurrent}
                    onChange={(e) => setGoalCurrent(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>
              {goalError && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {goalError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGoalForm(false)}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  บันทึกเป้าหมาย
                </button>
              </div>
            </form>
          )}

          <div className="space-y-4">
            {savingsGoals.map((goal) => {
              const pct =
                goal.targetAmount > 0
                  ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
                  : 0;
              return (
                <div
                  key={goal.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {goal.name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        กำหนด {formatThaiDateShort(goal.targetDate)} · ความคืบหน้า {pct}%
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal.id)}
                      aria-label={`ลบเป้าหมาย: ${goal.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: goal.color }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200">
                      {formatCurrencyTHB(goal.currentAmount)} / {formatCurrencyTHB(goal.targetAmount)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        step="500"
                        placeholder="จำนวนเติม"
                        aria-label={`เติมเงินเข้า ${goal.name}`}
                        value={depositDrafts[goal.id] ?? ''}
                        onChange={(e) =>
                          setDepositDrafts((prev) => ({
                            ...prev,
                            [goal.id]: e.target.value,
                          }))
                        }
                        className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-xs tabular-nums focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const amt = Number(depositDrafts[goal.id] ?? 0);
                          if (amt > 0) {
                            onContributeGoal(goal.id, amt);
                            setDepositDrafts((prev) => ({ ...prev, [goal.id]: '' }));
                          }
                        }}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        + เติมเงิน
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Savings Calculator */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <div className="mb-4 flex items-center gap-2">
            <Calculator className="h-5 w-5 text-amber-500" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              คำนวณแผนการออม
            </h2>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="calc-target" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                เป้าหมายที่อยากเก็บ (บาท)
              </label>
              <input
                id="calc-target"
                type="number"
                min="0"
                step="5000"
                value={calcTarget}
                onChange={(e) => setCalcTarget(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="calc-current" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                เงินเก็บที่มีอยู่ตอนนี้ (บาท)
              </label>
              <input
                id="calc-current"
                type="number"
                min="0"
                step="1000"
                value={calcCurrent}
                onChange={(e) => setCalcCurrent(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="calc-monthly" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                ออมได้เดือนละ (บาท)
              </label>
              <input
                id="calc-monthly"
                type="number"
                min="0"
                step="500"
                value={calcMonthly}
                onChange={(e) => setCalcMonthly(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="mt-5 rounded-xl bg-gradient-to-br from-amber-50 to-orange-50 p-4 dark:from-amber-500/15 dark:to-orange-500/10">
            <p className="text-xs font-medium text-amber-800 dark:text-amber-200">
              ยอดที่ยังต้องออมเพิ่ม
            </p>
            <p className="mt-1 font-mono text-xl font-bold text-amber-900 tabular-nums dark:text-amber-100">
              {formatCurrencyTHB(calcResult.remaining)}
            </p>
            <div className="mt-3 border-t border-amber-200/70 pt-3 text-xs text-amber-900 dark:border-amber-400/20 dark:text-amber-100">
              <p className="font-semibold">
                {calcResult.monthsNeeded === null
                  ? 'ไม่สามารถคำนวณได้'
                  : calcResult.monthsNeeded === 0
                  ? 'คุณถึงเป้าหมายแล้ว!'
                  : `ใช้เวลาประมาณ ${calcResult.monthsNeeded} เดือน`}
              </p>
              <p className="mt-0.5 text-amber-800/80 dark:text-amber-200/80">
                คาดว่าจะสำเร็จ: {calcResult.estimatedDateLabel}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
