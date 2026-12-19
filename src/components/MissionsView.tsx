import { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Circle,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Mission, MissionCategory } from '../types/app';
import { MISSION_CATEGORIES, MISSION_PRIORITIES } from '../utils/constants';
import { formatThaiDateShort, toISODate } from '../utils/lifeStats';

type MissionFilter = 'all' | 'pending' | 'overdue' | 'reminders' | 'completed';

interface MissionsViewProps {
  today: Date;
  missions: Mission[];
  onAddMission: () => void;
  onEditMission: (mission: Mission) => void;
  onDeleteMission: (id: string) => void;
  onToggleComplete: (id: string) => void;
  onToggleReminder: (id: string) => void;
}

const FILTER_TABS: Array<{ id: MissionFilter; label: string }> = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'pending', label: 'ยังไม่เสร็จ' },
  { id: 'overdue', label: 'เลยกำหนด' },
  { id: 'reminders', label: 'เปิดแจ้งเตือน' },
  { id: 'completed', label: 'เสร็จแล้ว' },
];

export function MissionsView({
  today,
  missions,
  onAddMission,
  onEditMission,
  onDeleteMission,
  onToggleComplete,
  onToggleReminder,
}: MissionsViewProps) {
  const [filter, setFilter] = useState<MissionFilter>('pending');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MissionCategory>('all');
  const [search, setSearch] = useState('');

  const todayISO = toISODate(today);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return missions
      .filter((m) => {
        if (filter === 'pending' && m.completed) return false;
        if (filter === 'completed' && !m.completed) return false;
        if (filter === 'overdue' && (m.completed || m.date >= todayISO)) return false;
        if (filter === 'reminders' && !m.reminderEnabled) return false;
        if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
        if (q && !`${m.title} ${m.description}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const prioDiff = MISSION_PRIORITIES[a.priority].rank - MISSION_PRIORITIES[b.priority].rank;
        if (prioDiff !== 0) return prioDiff;
        const dateDiff = a.date.localeCompare(b.date);
        return dateDiff !== 0 ? dateDiff : a.time.localeCompare(b.time);
      });
  }, [missions, filter, categoryFilter, search, todayISO]);

  const totalPending = missions.filter((m) => !m.completed).length;
  const totalOverdue = missions.filter((m) => !m.completed && m.date < todayISO).length;
  const totalCompleted = missions.filter((m) => m.completed).length;

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            ภารกิจที่รอดำเนินการ
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
            {totalPending}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            ภารกิจเลยกำหนด
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-rose-600 tabular-nums dark:text-rose-400">
            {totalOverdue}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            สำเร็จแล้วทั้งหมด
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
            {totalCompleted}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111A2E]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56 sm:flex-none">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาภารกิจ..."
                aria-label="ค้นหาภารกิจ"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | MissionCategory)}
              aria-label="กรองตามหมวดหมู่"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="all">ทุกหมวดหมู่</option>
              {(Object.keys(MISSION_CATEGORIES) as MissionCategory[]).map((key) => (
                <option key={key} value={key}>
                  {MISSION_CATEGORIES[key].label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onAddMission}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>เพิ่มภารกิจ</span>
            </button>
          </div>
        </div>

        <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                ไม่พบภารกิจที่ตรงกับเงื่อนไข
              </p>
              <button
                type="button"
                onClick={onAddMission}
                className="mt-3 rounded-xl bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300"
              >
                เพิ่มภารกิจใหม่
              </button>
            </div>
          ) : (
            filtered.map((mission) => {
              const cat = MISSION_CATEGORIES[mission.category];
              const prio = MISSION_PRIORITIES[mission.priority];
              const isOverdue = !mission.completed && mission.date < todayISO;
              return (
                <div
                  key={mission.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleComplete(mission.id)}
                      aria-label={
                        mission.completed
                          ? `ยกเลิกทำเสร็จ: ${mission.title}`
                          : `ทำเสร็จ: ${mission.title}`
                      }
                      className="mt-0.5 shrink-0 transition-transform active:scale-95"
                    >
                      {mission.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      ) : (
                        <Circle className="h-5 w-5 text-slate-300 hover:text-indigo-500 dark:text-slate-600 dark:hover:text-indigo-400" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold ${
                          mission.completed
                            ? 'text-slate-400 line-through dark:text-slate-500'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {mission.title}
                      </p>
                      {mission.description && (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {mission.description}
                        </p>
                      )}
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        <span className={cat.textClass}>{cat.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className={prio.textClass}>{prio.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`inline-flex items-center gap-1 ${isOverdue ? 'font-semibold text-rose-600 dark:text-rose-400' : ''}`}>
                          <Clock className="h-3 w-3" />
                          {isOverdue ? 'เลยกำหนด · ' : ''}
                          {formatThaiDateShort(mission.date)} {mission.time} น. ({mission.durationMinutes} นาที)
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 pl-8 sm:pl-0">
                    <button
                      type="button"
                      onClick={() => onToggleReminder(mission.id)}
                      aria-label={
                        mission.reminderEnabled
                          ? `ปิดแจ้งเตือน: ${mission.title}`
                          : `เปิดแจ้งเตือน: ${mission.title}`
                      }
                      className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                        mission.reminderEnabled
                          ? 'bg-amber-50 text-amber-600 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-400'
                          : 'bg-slate-100 text-slate-400 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-500'
                      }`}
                    >
                      {mission.reminderEnabled ? (
                        <Bell className="h-4 w-4" />
                      ) : (
                        <BellOff className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditMission(mission)}
                      aria-label={`แก้ไขภารกิจ: ${mission.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMission(mission.id)}
                      aria-label={`ลบภารกิจ: ${mission.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
