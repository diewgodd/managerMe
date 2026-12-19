import {
  BarChart3,
  BellRing,
  Bot,
  CalendarDays,
  LayoutDashboard,
  LogIn,
  LogOut,
  PiggyBank,
  RotateCcw,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import type { NavView } from '../types/app';
import type { YearProgressInfo } from '../utils/lifeStats';

interface SidebarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  alertCount: number;
  yearProgress: YearProgressInfo;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onResetDemo: () => void;
  userEmail: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{
  id: NavView;
  label: string;
  icon: typeof LayoutDashboard;
  accent: string;
}> = [
  { id: 'overview', label: 'ภาพรวม', icon: LayoutDashboard, accent: 'text-indigo-600 dark:text-indigo-400' },
  { id: 'calendar', label: 'ปฏิทินชีวิต', icon: CalendarDays, accent: 'text-sky-600 dark:text-sky-400' },
  { id: 'missions', label: 'ภารกิจและแจ้งเตือน', icon: BellRing, accent: 'text-rose-600 dark:text-rose-400' },
  { id: 'finance', label: 'รายรับ-รายจ่าย', icon: Wallet, accent: 'text-emerald-600 dark:text-emerald-400' },
  { id: 'planning', label: 'วางแผนการเงิน', icon: PiggyBank, accent: 'text-amber-600 dark:text-amber-400' },
  { id: 'analytics', label: 'สถิติรายเดือน', icon: BarChart3, accent: 'text-violet-600 dark:text-violet-400' },
  { id: 'smart_search', label: 'ค้นหาอัจฉริยะ', icon: Sparkles, accent: 'text-sky-600 dark:text-sky-400' },
  { id: 'assistant', label: 'ผู้ช่วย AI', icon: Bot, accent: 'text-indigo-600 dark:text-indigo-400' },
];

export function Sidebar({
  activeView,
  onSelectView,
  alertCount,
  yearProgress,
  mobileOpen,
  onCloseMobile,
  onResetDemo,
  userEmail,
  onSignIn,
  onSignOut,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col justify-between overflow-y-auto bg-white px-4 py-5 dark:bg-[#0F172A]">
      <div>
        <div className="mb-8 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-sky-500 text-sm font-bold text-white shadow-sm"
              aria-hidden="true"
            >
              ช
            </div>
            <span className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              Chivit
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="ปิดเมนูนำทาง"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="เมนูหลัก" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  onCloseMobile();
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? item.accent : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === 'missions' && alertCount > 0 && (
                  <span
                    aria-label={`แจ้งเตือน ${alertCount} รายการ`}
                    className="rounded-md bg-rose-600 px-1.5 py-0.5 text-[11px] font-semibold text-white tabular-nums"
                  >
                    {alertCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800">
        <div className="px-2">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              ความคืบหน้าปี {yearProgress.yearBE}
            </span>
            <span className="font-mono font-semibold text-indigo-600 tabular-nums dark:text-indigo-400">
              {yearProgress.percent}%
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500 transition-transform duration-300"
              style={{ width: `${yearProgress.percent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            วันที่ {yearProgress.dayOfYear} / {yearProgress.totalDays} · เหลือ {yearProgress.daysRemaining} วัน
          </p>
        </div>

        {userEmail ? (
          <div className="space-y-2 px-2">
            <p className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
              {userEmail}
            </p>
            <button
              type="button"
              onClick={onSignOut}
              className="flex w-full items-center gap-2 rounded-lg py-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span>ออกจากระบบ</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <LogIn className="h-3.5 w-3.5 shrink-0" />
            <span>เข้าสู่ระบบด้วย Google</span>
          </button>
        )}

        <button
          type="button"
          onClick={onResetDemo}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          <span>รีเซ็ตข้อมูลตัวอย่าง</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 lg:block dark:border-slate-800">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="เมนูนำทาง">
          <button
            type="button"
            aria-label="ปิดเมนู"
            onClick={onCloseMobile}
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-[1px]"
          />
          <div className="relative h-full w-72 max-w-[85vw] border-r border-slate-200 shadow-xl dark:border-slate-800">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
}
