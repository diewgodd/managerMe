import { Bell, Menu, Moon, Plus, Sun } from 'lucide-react';
import type { NavView } from '../types/app';
import { formatThaiDateShort, toISODate } from '../utils/lifeStats';

interface TopBarProps {
  activeView: NavView;
  now: Date;
  darkMode: boolean;
  alertCount: number;
  onToggleDarkMode: () => void;
  onOpenAlerts: () => void;
  onOpenMobileMenu: () => void;
  onQuickAdd: () => void;
}

const VIEW_TITLES: Record<NavView, string> = {
  overview: 'ภาพรวมชีวิตและการเงิน',
  calendar: 'ปฏิทินชีวิต',
  missions: 'ภารกิจและแจ้งเตือน',
  finance: 'รายรับ-รายจ่าย',
  planning: 'วางแผนการเงิน',
  analytics: 'สถิติรายเดือน',
  smart_search: 'ค้นหาอัจฉริยะ',
  assistant: 'ผู้ช่วย AI',
};

export function TopBar({
  activeView,
  now,
  darkMode,
  alertCount,
  onToggleDarkMode,
  onOpenAlerts,
  onOpenMobileMenu,
  onQuickAdd,
}: TopBarProps) {
  const isFinanceContext = activeView === 'finance' || activeView === 'planning';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-[#0F172A]/90">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="เปิดเมนูนำทาง"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg dark:text-white">
              {VIEW_TITLES[activeView]}
            </h1>
            <p className="hidden truncate text-xs text-slate-500 tabular-nums sm:block dark:text-slate-400">
              {formatThaiDateShort(toISODate(now))}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'สลับเป็นโหมดกลางวัน' : 'สลับเป็นโหมดกลางคืน'}
            className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {darkMode ? (
              <>
                <Sun className="h-4 w-4 text-amber-400" />
                <span className="hidden sm:inline">โหมดกลางวัน</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-indigo-600" />
                <span className="hidden sm:inline">โหมดกลางคืน</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAlerts}
            aria-label={`เปิดการแจ้งเตือนภารกิจ (${alertCount} รายการ)`}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Bell className="h-4 w-4" />
            {alertCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white tabular-nums">
                {alertCount > 9 ? '9+' : alertCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onQuickAdd}
            className="flex h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap sm:px-4 dark:bg-indigo-500 dark:hover:bg-indigo-600"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>{isFinanceContext ? 'บันทึกรายการ' : 'เพิ่มภารกิจ'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
