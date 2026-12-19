import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Mission, MissionCategory, MissionPriority } from '../types/app';
import { MISSION_CATEGORIES, MISSION_PRIORITIES } from '../utils/constants';
import { toISODate } from '../utils/lifeStats';

interface MissionModalProps {
  open: boolean;
  editingMission: Mission | null;
  defaultDate?: string;
  onClose: () => void;
  onSave: (data: Omit<Mission, 'id' | 'createdAt'>, editingId?: string) => void;
}

export function MissionModal({
  open,
  editingMission,
  defaultDate,
  onClose,
  onSave,
}: MissionModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(defaultDate || toISODate(new Date()));
  const [time, setTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [category, setCategory] = useState<MissionCategory>('work');
  const [priority, setPriority] = useState<MissionPriority>('high');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingMission) {
      setTitle(editingMission.title);
      setDescription(editingMission.description);
      setDate(editingMission.date);
      setTime(editingMission.time);
      setDurationMinutes(String(editingMission.durationMinutes));
      setCategory(editingMission.category);
      setPriority(editingMission.priority);
      setReminderEnabled(editingMission.reminderEnabled);
      setCompleted(editingMission.completed);
    } else {
      setTitle('');
      setDescription('');
      setDate(defaultDate || toISODate(new Date()));
      setTime('09:00');
      setDurationMinutes('60');
      setCategory('work');
      setPriority('high');
      setReminderEnabled(true);
      setCompleted(false);
    }
    setError('');
  }, [open, editingMission, defaultDate]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    const duration = Number(durationMinutes);
    if (!trimmed) {
      setError('กรุณากรอกชื่อภารกิจ');
      return;
    }
    if (!date) {
      setError('กรุณาเลือกวันที่');
      return;
    }
    if (!Number.isFinite(duration) || duration <= 0) {
      setError('กรุณาระบุระยะเวลาเป็นตัวเลขที่มากกว่า 0 นาที');
      return;
    }

    onSave(
      {
        title: trimmed,
        description: description.trim(),
        date,
        time: time || '09:00',
        durationMinutes: Math.round(duration),
        category,
        priority,
        completed,
        reminderEnabled,
      },
      editingMission?.id,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingMission ? 'แก้ไขภารกิจ' : 'เพิ่มภารกิจใหม่'}
    >
      <button
        type="button"
        aria-label="ปิดหน้าต่าง"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[1px]"
      />
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-[#0F172A]"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {editingMission ? 'แก้ไขภารกิจ' : 'เพิ่มภารกิจสำคัญ'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="mission-title" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              ชื่อภารกิจ *
            </label>
            <input
              id="mission-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น ส่งรายงานประจำเดือน, ตรวจสุขภาพ"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="mission-date" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                วันที่ *
              </label>
              <input
                id="mission-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="mission-time" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                เวลา
              </label>
              <input
                id="mission-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="mission-duration" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                ระยะเวลา (นาที)
              </label>
              <input
                id="mission-duration"
                type="number"
                min="5"
                step="5"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mission-category" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                หมวดหมู่
              </label>
              <select
                id="mission-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as MissionCategory)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {(Object.keys(MISSION_CATEGORIES) as MissionCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {MISSION_CATEGORIES[key].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mission-priority" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                ระดับความสำคัญ
              </label>
              <select
                id="mission-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as MissionPriority)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {(Object.keys(MISSION_PRIORITIES) as MissionPriority[]).map((key) => (
                  <option key={key} value={key}>
                    {MISSION_PRIORITIES[key].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="mission-desc" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              รายละเอียดเพิ่มเติม
            </label>
            <textarea
              id="mission-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="จดสิ่งที่ต้องเตรียมหรือบันทึกย่อ..."
              className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => setReminderEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>เปิดระบบแจ้งเตือนเมื่อใกล้ถึงกำหนด</span>
          </label>

          {error && (
            <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
              {error}
            </p>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
          >
            {editingMission ? 'บันทึกการแก้ไข' : 'สร้างภารกิจ'}
          </button>
        </div>
      </form>
    </div>
  );
}
