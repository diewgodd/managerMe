import {
  ArrowDownRight,
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { BudgetPlan, Mission, NavView, Transaction } from '../types/app';
import {
  ALL_TRANSACTION_CATEGORIES,
  MISSION_CATEGORIES,
  MISSION_PRIORITIES,
  THAI_MONTHS_FULL,
} from '../utils/constants';
import {
  buildExpenseBreakdown,
  buildYearlySummary,
  formatCurrencyTHB,
  formatThaiDateFull,
  formatThaiDateShort,
  getYearProgress,
  type MissionAlerts,
} from '../utils/lifeStats';

interface OverviewViewProps {
  now: Date;
  darkMode: boolean;
  missions: Mission[];
  transactions: Transaction[];
  budgetPlan: BudgetPlan;
  alerts: MissionAlerts;
  onNavigate: (view: NavView) => void;
  onToggleMission: (id: string) => void;
  onAddMission: () => void;
  onAddTransaction: () => void;
}

export function OverviewView({
  now,
  darkMode,
  missions,
  transactions,
  budgetPlan,
  alerts,
  onNavigate,
  onToggleMission,
  onAddMission,
  onAddTransaction,
}: OverviewViewProps) {
  const yearCE = now.getFullYear();
  const monthIdx = now.getMonth();
  const yearProgress = getYearProgress(now);
  const yearlySummary = buildYearlySummary(yearCE, transactions, missions);
  const currentMonth = yearlySummary[monthIdx];
  const expenseBreakdown = buildExpenseBreakdown(
    yearCE,
    monthIdx,
    transactions,
    budgetPlan,
  ).filter((item) => item.amount > 0);

  const timeString = now.toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const priorityMissions = [...alerts.overdue, ...alerts.today, ...alerts.upcoming].slice(0, 5);
  const recentTransactions = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const savingsProgress =
    budgetPlan.monthlySavingsGoal > 0
      ? Math.max(0, Math.min(100, Math.round((currentMonth.net / budgetPlan.monthlySavingsGoal) * 100)))
      : 0;

  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const gridColor = darkMode ? '#1E293B' : '#E2E8F0';
  const tooltipBg = darkMode ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = darkMode ? '#334155' : '#E2E8F0';

  return (
    <div className="space-y-6">
      {/* Hero Thai Date, Year & Time Banner */}
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-sky-600 p-6 text-white shadow-sm dark:from-indigo-700 dark:via-violet-800 dark:to-slate-900">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-medium text-indigo-100">
              {formatThaiDateFull(now)}
            </p>
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="font-mono text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
                {timeString}
              </span>
              <span className="text-sm font-medium text-indigo-100 tabular-nums">
                น. · ปี ค.ศ. {yearProgress.yearCE}
              </span>
            </div>
            <p className="max-w-xl text-sm text-indigo-100/95">
              {alerts.totalActiveAlerts > 0
                ? `คุณมีภารกิจสำคัญที่ต้องติดตาม ${alerts.totalActiveAlerts} รายการ (เลยกำหนด ${alerts.overdue.length} · วันนี้ ${alerts.today.length})`
                : 'ภารกิจทั้งหมดของคุณเรียบร้อยดี ไม่มีรายการค้างแจ้งเตือน'}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end">
            <div className="w-full min-w-[240px] rounded-xl bg-white/12 p-3.5 backdrop-blur-sm">
              <div className="flex items-baseline justify-between text-xs text-indigo-50">
                <span>เวลาของปี {yearProgress.yearBE}</span>
                <span className="font-mono font-semibold tabular-nums">
                  {yearProgress.percent}%
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-amber-300"
                  style={{ width: `${yearProgress.percent}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-indigo-100 tabular-nums">
                ผ่านมาแล้ว {yearProgress.dayOfYear} วัน · เหลือ {yearProgress.daysRemaining} วันในปีนี้
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onAddMission}
                className="flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-50"
              >
                <Plus className="h-4 w-4" />
                <span>เพิ่มภารกิจ</span>
              </button>
              <button
                type="button"
                onClick={onAddTransaction}
                className="flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/25"
              >
                <Wallet className="h-4 w-4" />
                <span>จดรายรับ-จ่าย</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Colorful KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              รายรับเดือน{THAI_MONTHS_FULL[monthIdx]}
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <ArrowUpRight className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
            {formatCurrencyTHB(currentMonth.income)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            เป้าหมาย {formatCurrencyTHB(budgetPlan.monthlyIncomeTarget)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              รายจ่ายเดือน{THAI_MONTHS_FULL[monthIdx]}
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              <ArrowDownRight className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
            {formatCurrencyTHB(currentMonth.expense)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {currentMonth.income > 0
              ? `คิดเป็น ${Math.round((currentMonth.expense / currentMonth.income) * 100)}% ของรายรับ`
              : 'ยังไม่มีรายรับในเดือนนี้'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              คงเหลือสุทธิเดือนนี้
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`mt-3 font-mono text-2xl font-bold tabular-nums ${
              currentMonth.net >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrencyTHB(currentMonth.net, true)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            เป้าออม {formatCurrencyTHB(budgetPlan.monthlySavingsGoal)} ({savingsProgress}%)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              ภารกิจที่สำเร็จเดือนนี้
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
            {currentMonth.missionsCompleted}/{currentMonth.missionsTotal}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            สำเร็จ {currentMonth.completionRate}% · โฟกัส {currentMonth.focusHours} ชม.
          </p>
        </div>
      </section>

      {/* Main Charts Row */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 xl:col-span-2 dark:border-slate-800 dark:bg-[#111A2E]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                สรุปรายรับ-รายจ่ายและเงินคงเหลือทั้งปี {yearProgress.yearBE}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                เปรียบเทียบยอดรายรับ รายจ่าย และคงเหลือสุทธิในแต่ละเดือน
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              ดูสถิติเชิงลึก →
            </button>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={yearlySummary} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="monthShort"
                  tick={{ fill: axisColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(value: unknown, name: unknown) => {
                    const labels: Record<string, string> = {
                      income: 'รายรับ',
                      expense: 'รายจ่าย',
                      net: 'คงเหลือสุทธิ',
                    };
                    return [formatCurrencyTHB(Number(value ?? 0)), labels[String(name)] ?? String(name)];
                  }}
                />
                <Legend
                  iconType="circle"
                  wrapperStyle={{ fontSize: 12, paddingTop: 6 }}
                  formatter={(value: string) =>
                    value === 'income'
                      ? 'รายรับ'
                      : value === 'expense'
                      ? 'รายจ่าย'
                      : 'คงเหลือสุทธิ'
                  }
                />
                <Bar dataKey="income" name="income" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                <Bar dataKey="expense" name="expense" fill="#F43F5E" radius={[6, 6, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                <Line
                  type="monotone"
                  dataKey="net"
                  name="net"
                  stroke="#6366F1"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#6366F1' }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                สัดส่วนรายจ่ายเดือนนี้
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                แยกตามหมวดหมู่ประจำเดือน{THAI_MONTHS_FULL[monthIdx]}
              </p>
            </div>
          </div>

          {expenseBreakdown.length === 0 ? (
            <div className="flex h-[260px] flex-col items-center justify-center text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                ยังไม่มีรายจ่ายในเดือนนี้
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="h-[180px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseBreakdown}
                      dataKey="amount"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2}
                      isAnimationActive={false}
                    >
                      {expenseBreakdown.map((entry) => (
                        <Cell key={entry.category} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: 12,
                        fontSize: 12,
                      }}
                      formatter={(value: unknown) => [formatCurrencyTHB(Number(value ?? 0)), 'ยอดจ่าย']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5">
                {expenseBreakdown.slice(0, 5).map((item) => (
                  <div key={item.category} className="flex items-center justify-between text-xs">
                    <span className="flex min-w-0 items-center gap-2 text-slate-700 dark:text-slate-300">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="ml-2 shrink-0 font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                      {item.sharePercent}% · {formatCurrencyTHB(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Bottom 2-Column Row: Priority Missions & Recent Finance */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BellRing className="h-4 w-4 text-rose-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                ภารกิจสำคัญใกล้ถึงกำหนด
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('missions')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              จัดการทั้งหมด →
            </button>
          </div>

          {priorityMissions.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                ไม่มีภารกิจเร่งด่วนค้างอยู่
              </p>
              <button
                type="button"
                onClick={onAddMission}
                className="mt-3 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300"
              >
                เพิ่มภารกิจแรก
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {priorityMissions.map((mission) => {
                const cat = MISSION_CATEGORIES[mission.category];
                const prio = MISSION_PRIORITIES[mission.priority];
                return (
                  <div key={mission.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => onToggleMission(mission.id)}
                      aria-label={`ทำเครื่องหมายว่าเสร็จ: ${mission.title}`}
                      className="mt-0.5 shrink-0 text-slate-400 transition-colors hover:text-emerald-600 dark:text-slate-500 dark:hover:text-emerald-400"
                    >
                      <Circle className="h-5 w-5" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {mission.title}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        <span>{cat.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className={prio.textClass}>{prio.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatThaiDateShort(mission.date)} {mission.time} น.
                        </span>
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              รายการรายรับ-รายจ่ายล่าสุด
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              ดูบัญชีทั้งหมด →
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentTransactions.map((tx) => {
              const cat = ALL_TRANSACTION_CATEGORIES[tx.category];
              return (
                <div key={tx.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {tx.note || cat?.label || tx.category}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {cat?.label} · {formatThaiDateShort(tx.date)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-sm font-bold tabular-nums ${
                      tx.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatCurrencyTHB(tx.type === 'income' ? tx.amount : -tx.amount, true)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
