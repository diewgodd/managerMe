import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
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
import type { BudgetPlan, Mission, Transaction } from '../types/app';
import { THAI_MONTHS_FULL } from '../utils/constants';
import {
  buildExpenseBreakdown,
  buildYearlySummary,
  formatCurrencyTHB,
  parseISODate,
  toBuddhistYear,
} from '../utils/lifeStats';

interface AnalyticsViewProps {
  today: Date;
  darkMode: boolean;
  missions: Mission[];
  transactions: Transaction[];
  budgetPlan: BudgetPlan;
}

export function AnalyticsView({
  today,
  darkMode,
  missions,
  transactions,
  budgetPlan,
}: AnalyticsViewProps) {
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());

  const availableYears = useMemo(() => {
    const years = new Set<number>([today.getFullYear(), today.getFullYear() - 1]);
    for (const tx of transactions) years.add(parseISODate(tx.date).getFullYear());
    for (const m of missions) years.add(parseISODate(m.date).getFullYear());
    return Array.from(years).sort((a, b) => b - a);
  }, [transactions, missions, today]);

  const yearlyData = useMemo(
    () => buildYearlySummary(selectedYear, transactions, missions),
    [selectedYear, transactions, missions],
  );

  const monthBreakdown = useMemo(
    () =>
      buildExpenseBreakdown(selectedYear, selectedMonth, transactions, budgetPlan).filter(
        (item) => item.amount > 0,
      ),
    [selectedYear, selectedMonth, transactions, budgetPlan],
  );

  const totals = useMemo(() => {
    return yearlyData.reduce(
      (acc, p) => {
        acc.income += p.income;
        acc.expense += p.expense;
        acc.net += p.net;
        acc.missionsTotal += p.missionsTotal;
        acc.missionsCompleted += p.missionsCompleted;
        acc.focusHours += p.focusHours;
        return acc;
      },
      {
        income: 0,
        expense: 0,
        net: 0,
        missionsTotal: 0,
        missionsCompleted: 0,
        focusHours: 0,
      },
    );
  }, [yearlyData]);

  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const gridColor = darkMode ? '#1E293B' : '#E2E8F0';
  const tooltipBg = darkMode ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = darkMode ? '#334155' : '#E2E8F0';

  const yearCompletionRate =
    totals.missionsTotal > 0
      ? Math.round((totals.missionsCompleted / totals.missionsTotal) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-[#111A2E]">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            สรุปสถิติการใช้งานและการเงินประจำปี พ.ศ. {toBuddhistYear(selectedYear)}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            วิเคราะห์ภาพรวมทั้งปีและเจาะลึกรายจ่ายแต่ละเดือนได้ทันที
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            aria-label="เลือกปีสำหรับดูสถิติ"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                พ.ศ. {toBuddhistYear(y)} (ค.ศ. {y})
              </option>
            ))}
          </select>

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            aria-label="เลือกเดือนสำหรับเจาะลึกรายจ่าย"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {THAI_MONTHS_FULL.map((name, idx) => (
              <option key={name} value={idx}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Yearly KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            รายรับสะสมทั้งปี
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatCurrencyTHB(totals.income)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            รายจ่ายสะสมทั้งปี
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-rose-600 tabular-nums dark:text-rose-400">
            {formatCurrencyTHB(totals.expense)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            เงินคงเหลือสุทธิทั้งปี
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
            {formatCurrencyTHB(totals.net, true)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            อัตราความสำเร็จภารกิจทั้งปี
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
            {yearCompletionRate}%
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {totals.missionsCompleted}/{totals.missionsTotal} ภารกิจ · {Math.round(totals.focusHours * 10) / 10} ชม.
          </p>
        </div>
      </section>

      {/* Chart 1: Financial Trend */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          กราฟเปรียบเทียบรายรับ รายจ่าย และเงินออมสุทธิรายเดือน
        </h3>
        <div className="mt-4 h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={yearlyData} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="monthShort" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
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
                formatter={(value: string) =>
                  value === 'income'
                    ? 'รายรับ'
                    : value === 'expense'
                    ? 'รายจ่าย'
                    : 'คงเหลือสุทธิ'
                }
              />
              <Bar dataKey="income" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={24} isAnimationActive={false} />
              <Bar dataKey="expense" fill="#F43F5E" radius={[6, 6, 0, 0]} maxBarSize={24} isAnimationActive={false} />
              <Area
                type="monotone"
                dataKey="net"
                fill="#6366F1"
                fillOpacity={0.12}
                stroke="#6366F1"
                strokeWidth={2.5}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Chart 2 & 3: Mission Completion + Monthly Category Breakdown */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            สถิติภารกิจที่สำเร็จและชั่วโมงโฟกัสรายเดือน
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            ติดตามความสม่ำเสมอในการจัดการเวลาชีวิตตลอดปี
          </p>
          <div className="mt-4 h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={yearlyData} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="monthShort" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="left" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 100]}
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(value: unknown, name: unknown) => {
                    if (name === 'missionsCompleted') return [`${value} ภารกิจ`, 'ทำสำเร็จ'];
                    if (name === 'completionRate') return [`${value}%`, 'อัตราความสำเร็จ'];
                    return [`${value} ชม.`, 'เวลาโฟกัส'];
                  }}
                />
                <Legend
                  iconType="circle"
                  wrapperStyle={{ fontSize: 12, paddingTop: 4 }}
                  formatter={(value: string) =>
                    value === 'missionsCompleted' ? 'ภารกิจสำเร็จ' : 'อัตราความสำเร็จ (%)'
                  }
                />
                <Bar yAxisId="left" dataKey="missionsCompleted" fill="#0EA5E9" radius={[6, 6, 0, 0]} maxBarSize={22} isAnimationActive={false} />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="completionRate"
                  stroke="#F59E0B"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#F59E0B' }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            เจาะลึกรายจ่ายเดือน{THAI_MONTHS_FULL[selectedMonth]}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            สัดส่วนและยอดใช้จ่ายแยกตามหมวดหมู่
          </p>

          {monthBreakdown.length === 0 ? (
            <div className="flex h-[280px] items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              ไม่มีข้อมูลรายจ่ายในเดือน{THAI_MONTHS_FULL[selectedMonth]}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-center">
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={monthBreakdown}
                      dataKey="amount"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={82}
                      paddingAngle={2}
                      isAnimationActive={false}
                    >
                      {monthBreakdown.map((entry) => (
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

              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={monthBreakdown}
                    layout="vertical"
                    margin={{ top: 4, right: 12, left: 0, bottom: 4 }}
                  >
                    <XAxis type="number" hide />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={100}
                      tick={{ fill: axisColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: 12,
                        fontSize: 12,
                      }}
                      formatter={(value: unknown) => [formatCurrencyTHB(Number(value ?? 0)), 'ยอดจ่าย']}
                    />
                    <Bar dataKey="amount" radius={[0, 6, 6, 0]} maxBarSize={18} isAnimationActive={false}>
                      {monthBreakdown.map((entry) => (
                        <Cell key={entry.category} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Monthly Comparative Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
        <h3 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
          ตารางสรุปรายเดือนประจำปี พ.ศ. {toBuddhistYear(selectedYear)}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-3 pr-4">เดือน</th>
                <th className="py-3 pr-4 text-right">รายรับ</th>
                <th className="py-3 pr-4 text-right">รายจ่าย</th>
                <th className="py-3 pr-4 text-right">คงเหลือสุทธิ</th>
                <th className="py-3 pr-4 text-right">ภารกิจสำเร็จ</th>
                <th className="py-3 text-right">เวลาโฟกัส</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {yearlyData.map((row) => (
                <tr
                  key={row.monthIndex}
                  className={`transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                    row.monthIndex === selectedMonth ? 'bg-indigo-50/50 dark:bg-indigo-500/10' : ''
                  }`}
                >
                  <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">
                    {row.monthFull}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-xs font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                    {formatCurrencyTHB(row.income)}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-xs font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                    {formatCurrencyTHB(row.expense)}
                  </td>
                  <td
                    className={`py-2.5 pr-4 text-right font-mono text-xs font-bold tabular-nums ${
                      row.net >= 0
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatCurrencyTHB(row.net, true)}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                    {row.missionsCompleted}/{row.missionsTotal} ({row.completionRate}%)
                  </td>
                  <td className="py-2.5 text-right font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                    {row.focusHours} ชม.
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
