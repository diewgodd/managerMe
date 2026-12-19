import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Plus,
  Wallet,
} from 'lucide-react';
import type { Mission, Transaction } from '../types/app';
import {
  ALL_TRANSACTION_CATEGORIES,
  MISSION_CATEGORIES,
  THAI_MONTHS_FULL,
  THAI_WEEKDAYS_SHORT,
} from '../utils/constants';
import {
  buildCalendarGrid,
  formatCurrencyTHB,
  formatThaiDateShort,
  toBuddhistYear,
  toISODate,
} from '../utils/lifeStats';

interface CalendarViewProps {
  today: Date;
  missions: Mission[];
  transactions: Transaction[];
  onToggleMission: (id: string) => void;
  onAddMissionForDate: (dateISO: string) => void;
  onAddTransactionForDate: (dateISO: string) => void;
}

export function CalendarView({
  today,
  missions,
  transactions,
  onToggleMission,
  onAddMissionForDate,
  onAddTransactionForDate,
}: CalendarViewProps) {
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedISO, setSelectedISO] = useState(toISODate(today));

  const todayISO = toISODate(today);
  const cells = useMemo(() => buildCalendarGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const missionsByDate = useMemo(() => {
    const map = new Map<string, Mission[]>();
    for (const m of missions) {
      const list = map.get(m.date) ?? [];
      list.push(m);
      map.set(m.date, list);
    }
    return map;
  }, [missions]);

  const txByDate = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const t of transactions) {
      const list = map.get(t.date) ?? [];
      list.push(t);
      map.set(t.date, list);
    }
    return map;
  }, [transactions]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedISO(todayISO);
  };

  const selectedMissions = (missionsByDate.get(selectedISO) ?? []).sort((a, b) =>
    a.time.localeCompare(b.time),
  );
  const selectedTxs = txByDate.get(selectedISO) ?? [];
  const selectedIncome = selectedTxs
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const selectedExpense = selectedTxs
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      {/* Calendar Grid */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 xl:col-span-2 dark:border-slate-800 dark:bg-[#111A2E]">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {THAI_MONTHS_FULL[viewMonth]} พ.ศ. {toBuddhistYear(viewYear)}
            </h2>
            <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
              ค.ศ. {viewYear} · เลือกวันที่เพื่อดูภารกิจและยอดเงินประจำวัน
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goToday}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              วันนี้
            </button>
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="เดือนก่อนหน้า"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="เดือนถัดไป"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
          {THAI_WEEKDAYS_SHORT.map((day, idx) => (
            <div
              key={day}
              className={`py-2 ${idx === 0 ? 'text-rose-500' : idx === 6 ? 'text-indigo-500' : ''}`}
            >
              {day}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {cells.map((dateObj, idx) => {
            if (!dateObj) {
              return <div key={`empty-${idx}`} className="h-16 rounded-xl sm:h-20" />;
            }
            const iso = toISODate(dateObj);
            const isSelected = iso === selectedISO;
            const isToday = iso === todayISO;
            const dayMissions = missionsByDate.get(iso) ?? [];
            const dayTxs = txByDate.get(iso) ?? [];
            const hasPendingUrgent = dayMissions.some(
              (m) => !m.completed && m.priority === 'urgent',
            );
            const hasIncome = dayTxs.some((t) => t.type === 'income');
            const hasExpense = dayTxs.some((t) => t.type === 'expense');

            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedISO(iso)}
                className={`flex h-16 flex-col items-center justify-between rounded-xl border p-2 text-left transition-colors sm:h-20 sm:items-start ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-500/20'
                    : isToday
                    ? 'border-amber-300 bg-amber-50/70 dark:border-amber-500/50 dark:bg-amber-500/10'
                    : 'border-slate-100 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-100/70 dark:border-slate-800 dark:bg-slate-900/40 dark:hover:border-slate-700'
                }`}
              >
                <span
                  className={`font-mono text-xs font-semibold tabular-nums sm:text-sm ${
                    isSelected
                      ? 'text-indigo-700 dark:text-indigo-200'
                      : isToday
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {dateObj.getDate()}
                </span>

                <div className="flex flex-wrap items-center gap-1">
                  {dayMissions.length > 0 && (
                    <span
                      className={`h-2 w-2 rounded-full ${
                        hasPendingUrgent ? 'bg-rose-500' : 'bg-indigo-500'
                      }`}
                      title={`ภารกิจ ${dayMissions.length} รายการ`}
                    />
                  )}
                  {hasIncome && (
                    <span className="h-2 w-2 rounded-full bg-emerald-500" title="มีรายรับ" />
                  )}
                  {hasExpense && (
                    <span className="h-2 w-2 rounded-full bg-amber-500" title="มีรายจ่าย" />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" />
            ภารกิจด่วนมาก
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-indigo-500" aria-hidden="true" />
            ภารกิจทั่วไป
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            รายรับ
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
            รายจ่าย
          </span>
        </div>
      </section>

      {/* Selected Day Panel */}
      <aside className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
        <div>
          <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
            {selectedISO === todayISO ? 'วันนี้' : 'วันที่เลือก'}
          </p>
          <h3 className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums dark:text-white">
            {formatThaiDateShort(selectedISO)}
          </h3>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onAddMissionForDate(selectedISO)}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>เพิ่มภารกิจ</span>
            </button>
            <button
              type="button"
              onClick={() => onAddTransactionForDate(selectedISO)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>จดการเงิน</span>
            </button>
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            ภารกิจประจำวัน ({selectedMissions.length})
          </h4>
          {selectedMissions.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ยังไม่มีภารกิจในวันนี้
            </p>
          ) : (
            <div className="space-y-2">
              {selectedMissions.map((m) => (
                <div
                  key={m.id}
                  className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"
                >
                  <button
                    type="button"
                    onClick={() => onToggleMission(m.id)}
                    aria-label={m.completed ? `ยกเลิกเสร็จสิ้น: ${m.title}` : `ทำเสร็จ: ${m.title}`}
                    className="mt-0.5 shrink-0"
                  >
                    {m.completed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate-400 hover:text-indigo-500" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        m.completed
                          ? 'text-slate-400 line-through dark:text-slate-500'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {m.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {m.time} น. · {MISSION_CATEGORIES[m.category].label} · {m.durationMinutes} นาที
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">
              การเงินประจำวัน ({selectedTxs.length})
            </span>
            {(selectedIncome > 0 || selectedExpense > 0) && (
              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                +{formatCurrencyTHB(selectedIncome).replace('฿', '')} / -{formatCurrencyTHB(selectedExpense).replace('฿', '')}
              </span>
            )}
          </div>
          {selectedTxs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ไม่มีรายการรับ-จ่ายในวันนี้
            </p>
          ) : (
            <div className="space-y-2">
              {selectedTxs.map((tx) => {
                const cat = ALL_TRANSACTION_CATEGORIES[tx.category];
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs dark:bg-slate-800/60"
                  >
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                      {tx.note || cat?.label}
                    </span>
                    <span
                      className={`shrink-0 font-mono font-semibold tabular-nums ${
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
          )}
        </div>
      </aside>
    </div>
  );
}
