import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Transaction, TransactionCategory, TransactionType } from '../types/app';
import {
  ALL_TRANSACTION_CATEGORIES,
  PAYMENT_METHODS,
  THAI_MONTHS_FULL,
} from '../utils/constants';
import {
  formatCurrencyTHB,
  formatThaiDateShort,
  generateTransactionsCsv,
  parseISODate,
  toBuddhistYear,
} from '../utils/lifeStats';

interface FinanceViewProps {
  today: Date;
  transactions: Transaction[];
  onAddTransaction: (type?: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onExportSuccess: () => void;
}

export function FinanceView({
  today,
  transactions,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onExportSuccess,
}: FinanceViewProps) {
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>(today.getMonth());
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TransactionCategory>('all');
  const [search, setSearch] = useState('');

  const availableYears = useMemo(() => {
    const years = new Set<number>([today.getFullYear(), today.getFullYear() - 1]);
    for (const tx of transactions) {
      years.add(parseISODate(tx.date).getFullYear());
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [transactions, today]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        const d = parseISODate(tx.date);
        if (d.getFullYear() !== selectedYear) return false;
        if (selectedMonth !== 'all' && d.getMonth() !== selectedMonth) return false;
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        if (q) {
          const catLabel = ALL_TRANSACTION_CATEGORIES[tx.category]?.label ?? '';
          const haystack = `${tx.note} ${catLabel} ${PAYMENT_METHODS[tx.paymentMethod]}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, selectedYear, selectedMonth, typeFilter, categoryFilter, search]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    const net = income - expense;
    const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;
    return { income, expense, net, savingsRate };
  }, [filtered]);

  const handleExportCsv = () => {
    const csvContent = `\uFEFF${generateTransactionsCsv(filtered)}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `chivit-finance-${toBuddhistYear(selectedYear)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onExportSuccess();
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              รายรับรวม
            </span>
            <ArrowUpRight className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatCurrencyTHB(summary.income)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              รายจ่ายรวม
            </span>
            <ArrowDownRight className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-rose-600 tabular-nums dark:text-rose-400">
            {formatCurrencyTHB(summary.expense)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            คงเหลือสุทธิ
          </span>
          <p
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              summary.net >= 0
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrencyTHB(summary.net, true)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            อัตราเงินคงเหลือ
          </span>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
            {summary.savingsRate}%
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            จากทั้งหมด {filtered.length} รายการ
          </p>
        </div>
      </section>

      {/* Filters & Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {(
                [
                  { id: 'all', label: 'ทั้งหมด' },
                  { id: 'income', label: 'รายรับ' },
                  { id: 'expense', label: 'รายจ่าย' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    typeFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              value={selectedMonth}
              onChange={(e) =>
                setSelectedMonth(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              aria-label="เลือกเดือน"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="all">ทุกเดือน</option>
              {THAI_MONTHS_FULL.map((name, idx) => (
                <option key={name} value={idx}>
                  {name}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              aria-label="เลือกปี"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  พ.ศ. {toBuddhistYear(y)}
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | TransactionCategory)
              }
              aria-label="กรองตามหมวดหมู่"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="all">ทุกหมวดหมู่</option>
              {(Object.keys(ALL_TRANSACTION_CATEGORIES) as TransactionCategory[]).map((k) => (
                <option key={k} value={k}>
                  {ALL_TRANSACTION_CATEGORIES[k].label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-48 sm:flex-none">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหารายการ..."
                aria-label="ค้นหารายการการเงิน"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>ส่งออก CSV</span>
            </button>

            <button
              type="button"
              onClick={() => onAddTransaction('income')}
              className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>รายรับ</span>
            </button>

            <button
              type="button"
              onClick={() => onAddTransaction('expense')}
              className="flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>รายจ่าย</span>
            </button>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                ยังไม่มีรายการการเงินที่ตรงกับตัวกรอง
              </p>
              <button
                type="button"
                onClick={() => onAddTransaction('expense')}
                className="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                บันทึกรายการแรก
              </button>
            </div>
          ) : (
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-3 pr-4">วันที่</th>
                  <th className="py-3 pr-4">รายการ / บันทึก</th>
                  <th className="py-3 pr-4">หมวดหมู่</th>
                  <th className="py-3 pr-4">ช่องทาง</th>
                  <th className="py-3 pr-4 text-right">จำนวนเงิน</th>
                  <th className="py-3 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((tx) => {
                  const cat = ALL_TRANSACTION_CATEGORIES[tx.category];
                  return (
                    <tr
                      key={tx.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 pr-4 text-xs text-slate-500 tabular-nums whitespace-nowrap dark:text-slate-400">
                        {formatThaiDateShort(tx.date)}
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">
                        {tx.note || cat?.label}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap dark:text-slate-300">
                        {cat?.label} · {tx.type === 'income' ? 'รายรับ' : 'รายจ่าย'}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap dark:text-slate-400">
                        {PAYMENT_METHODS[tx.paymentMethod]}
                      </td>
                      <td
                        className={`py-3 pr-4 text-right font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatCurrencyTHB(tx.type === 'income' ? tx.amount : -tx.amount, true)}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            aria-label={`แก้ไขรายการ: ${tx.note || cat?.label}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx.id)}
                            aria-label={`ลบรายการ: ${tx.note || cat?.label}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
