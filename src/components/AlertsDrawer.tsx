import { Bell, BellOff, CheckCircle2, Clock, X } from 'lucide-react';
import type { Mission } from '../types/app';
import { MISSION_CATEGORIES, MISSION_PRIORITIES } from '../utils/constants';
import { formatThaiDateShort, type MissionAlerts } from '../utils/lifeStats';

interface AlertsDrawerProps {
  open: boolean;
  alerts: MissionAlerts;
  browserNotifSupported: boolean;
  browserNotifEnabled: boolean;
  browserNotifDenied: boolean;
  onToggleBrowserNotif: () => void;
  onClose: () => void;
  onCompleteMission: (id: string) => void;
  onDismissAlert: (id: string) => void;
  onGoToMissions: () => void;
}

export function AlertsDrawer({
  open,
  alerts,
  browserNotifSupported,
  browserNotifEnabled,
  browserNotifDenied,
  onToggleBrowserNotif,
  onClose,
  onCompleteMission,
  onDismissAlert,
  onGoToMissions,
}: AlertsDrawerProps) {
  if (!open) return null;

  const renderGroup = (title: string, items: Mission[], toneClass: string) => {
    if (items.length === 0) return null;
    return (
      <section className="space-y-2.5">
        <h3 className={`text-xs font-semibold ${toneClass}`}>
          {title} ({items.length})
        </h3>
        <div className="space-y-2">
          {items.map((mission) => {
            const cat = MISSION_CATEGORIES[mission.category];
            const prio = MISSION_PRIORITIES[mission.priority];
            return (
              <div
                key={mission.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700/80 dark:bg-slate-800/60"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {mission.title}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      <span>{cat.label}</span>
                      <span aria-hidden="true">·</span>
                      <span className={prio.textClass}>{prio.label}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {formatThaiDateShort(mission.date)} {mission.time} น.
                      </span>
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onCompleteMission(mission.id)}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>ทำเสร็จแล้ว</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissAlert(mission.id)}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <BellOff className="h-3.5 w-3.5" />
                    <span>ซ่อน</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="ศูนย์แจ้งเตือนภารกิจสำคัญ"
    >
      <button
        type="button"
        aria-label="ปิดหน้าต่างแจ้งเตือน"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/45 backdrop-blur-[1px]"
      />
      <div className="relative flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              แจ้งเตือนภารกิจสำคัญ
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              แสดงภารกิจที่เลยกำหนด วันนี้ และภายใน 7 วันข้างหน้า
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Browser Notification Opt-in */}
        {browserNotifSupported && (
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-900/40">
            <div className="flex items-start gap-2.5">
              <Bell className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  แจ้งเตือนผ่านเบราว์เซอร์
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {browserNotifDenied
                    ? 'เบราว์เซอร์ปิดสิทธิ์การแจ้งเตือนไว้ กรุณาเปิดในตั้งค่าเว็บไซต์'
                    : browserNotifEnabled
                    ? 'เปิดอยู่ — จะแจ้งเตือนภารกิจที่เลยกำหนดหรือถึงวันนี้'
                    : 'รับการแจ้งเตือนนอกหน้าต่างแอปเมื่อถึงเวลาภารกิจ'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={browserNotifDenied}
              onClick={onToggleBrowserNotif}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                browserNotifEnabled
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              {browserNotifEnabled ? 'ปิด' : 'เปิด'}
            </button>
          </div>
        )}

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {alerts.totalActiveAlerts === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                <Clock className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                ไม่มีภารกิจค้างแจ้งเตือน
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                คุณจัดการเวลาได้เรียบร้อยดีมาก
              </p>
            </div>
          ) : (
            <>
              {renderGroup('เลยกำหนด', alerts.overdue, 'text-rose-600 dark:text-rose-400')}
              {renderGroup('ภารกิจวันนี้', alerts.today, 'text-amber-600 dark:text-amber-400')}
              {renderGroup('ภายใน 7 วันข้างหน้า', alerts.upcoming, 'text-indigo-600 dark:text-indigo-400')}
            </>
          )}
        </div>

        <div className="border-t border-slate-200 px-5 py-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoToMissions();
            }}
            className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            ดูภารกิจทั้งหมด
          </button>
        </div>
      </div>
    </div>
  );
}
