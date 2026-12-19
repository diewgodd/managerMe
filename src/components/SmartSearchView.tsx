import { useRef, useState } from 'react';
import {
  CalendarCheck,
  FileAudio,
  ImagePlus,
  Loader2,
  Search,
  Sparkles,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import { auth, authFetch } from '../lib/firebase';
import type { Mission, NavView, SavingsGoal, Transaction } from '../types/app';
import { ALL_TRANSACTION_CATEGORIES, MISSION_CATEGORIES } from '../utils/constants';
import { formatCurrencyTHB, formatThaiDateShort } from '../utils/lifeStats';

interface SearchResultItem {
  id: string;
  kind: 'mission' | 'transaction' | 'goal';
  title: string;
  subtitle: string;
  meta: string;
  matchPercent: number;
}

interface SmartSearchViewProps {
  missions: Mission[];
  transactions: Transaction[];
  savingsGoals: SavingsGoal[];
  isSignedIn: boolean;
  onNavigate: (view: NavView) => void;
}

const SAMPLE_QUERIES = [
  'รายจ่ายเกี่ยวกับอาหารและกาแฟ',
  'ภารกิจเรื่องสุขภาพและการออกกำลังกาย',
  'แผนเก็บเงินท่องเที่ยวและเป้าหมายสำคัญ',
  'บิลและค่าใช้จ่ายจำเป็นประจำเดือน',
];

export function SmartSearchView({
  missions,
  transactions,
  savingsGoals,
  isSignedIn,
  onNavigate,
}: SmartSearchViewProps) {
  const [query, setQuery] = useState('');
  const [mediaFile, setMediaFile] = useState<{
    name: string;
    mimeType: string;
    base64: string;
    previewUrl?: string;
    kind: 'image' | 'audio';
  } | null>(null);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [searchedCount, setSearchedCount] = useState<number | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError('กรุณาเลือกไฟล์รูปภาพหรือเสียงขนาดไม่เกิน 4 MB');
      return;
    }
    const isImage = file.type.startsWith('image/');
    const isAudio = file.type.startsWith('audio/');
    if (!isImage && !isAudio) {
      setError('รองรับเฉพาะไฟล์รูปภาพ (PNG/JPG/WEBP) หรือไฟล์เสียง (MP3/WAV/M4A/WEBM)');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const resultStr = String(reader.result ?? '');
      setMediaFile({
        name: file.name,
        mimeType: file.type,
        base64: resultStr,
        previewUrl: isImage ? resultStr : undefined,
        kind: isImage ? 'image' : 'audio',
      });
      setError('');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const buildSearchableItems = () => {
    const missionItems = missions.map((m) => ({
      id: m.id,
      kind: 'mission' as const,
      title: m.title,
      subtitle: `${MISSION_CATEGORIES[m.category].label} · ${formatThaiDateShort(m.date)} ${m.time} น.`,
      meta: m.completed ? 'เสร็จแล้ว' : 'ยังไม่เสร็จ',
      text: `ภารกิจ: ${m.title}. รายละเอียด: ${m.description}. หมวดหมู่: ${MISSION_CATEGORIES[m.category].label}. วันที่: ${m.date}`,
    }));

    const txItems = transactions.map((tx) => {
      const catLabel = ALL_TRANSACTION_CATEGORIES[tx.category]?.label ?? tx.category;
      return {
        id: tx.id,
        kind: 'transaction' as const,
        title: tx.note || catLabel,
        subtitle: `${catLabel} · ${formatThaiDateShort(tx.date)}`,
        meta: formatCurrencyTHB(tx.type === 'income' ? tx.amount : -tx.amount, true),
        text: `${tx.type === 'income' ? 'รายรับ' : 'รายจ่าย'}: ${tx.note || catLabel}. หมวดหมู่: ${catLabel}. จำนวนเงิน: ${tx.amount} บาท. วันที่: ${tx.date}`,
      };
    });

    const goalItems = savingsGoals.map((g) => ({
      id: g.id,
      kind: 'goal' as const,
      title: g.name,
      subtitle: `เป้าหมายการออม · กำหนด ${formatThaiDateShort(g.targetDate)}`,
      meta: `${formatCurrencyTHB(g.currentAmount)} / ${formatCurrencyTHB(g.targetAmount)}`,
      text: `เป้าหมายเงินออม: ${g.name}. เก็บแล้ว ${g.currentAmount} จาก ${g.targetAmount} บาท. กำหนด ${g.targetDate}`,
    }));

    return [...missionItems, ...txItems, ...goalItems];
  };

  const runSearch = async (overrideQuery?: string) => {
    const activeQuery = (overrideQuery ?? query).trim();
    if (!activeQuery && !mediaFile) {
      setError('กรุณาพิมพ์คำค้นหา หรือแนบรูปภาพ/เสียง');
      return;
    }
    setLoading(true);
    setError('');
    setHasSearched(true);

    try {
      const payload = {
        query: activeQuery,
        media: mediaFile
          ? { data: mediaFile.base64, mimeType: mediaFile.mimeType }
          : undefined,
        ...(isSignedIn && auth.currentUser ? {} : { items: buildSearchableItems() }),
      };

      const response =
        isSignedIn && auth.currentUser
          ? await authFetch('/api/ai/search', {
              method: 'POST',
              body: JSON.stringify(payload),
            })
          : await fetch('/api/ai/search', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'เกิดข้อผิดพลาดในการค้นหา');
      }
      setResults(Array.isArray(data.results) ? data.results : []);
      setSearchedCount(typeof data.searchedCount === 'number' ? data.searchedCount : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อระบบค้นหาอัจฉริยะได้');
      setResults([]);
      setSearchedCount(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch();
  };

  const handleJump = (kind: SearchResultItem['kind']) => {
    if (kind === 'mission') onNavigate('missions');
    else if (kind === 'transaction') onNavigate('finance');
    else onNavigate('planning');
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111A2E]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              ค้นหาอัจฉริยะตามความหมาย
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              ค้นหาภารกิจ รายรับ-รายจ่าย และเป้าหมายการเงินทั้งหมดได้ทั้งจากข้อความ รูปภาพใบเสร็จ หรือคลิปเสียง ระบบจะจัดอันดับรายการที่เกี่ยวข้องที่สุดให้ทันที
            </p>
          </div>
          <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 sm:flex dark:bg-sky-500/15 dark:text-sky-400">
            <Sparkles className="h-5 w-5" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="เช่น หาค่าใช้จ่ายที่เกี่ยวกับการเดินทาง, ภารกิจเรื่องครอบครัว..."
                aria-label="คำค้นหาอัจฉริยะ"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,audio/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ImagePlus className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <span>แนบรูป/เสียง</span>
            </button>

            <button
              type="submit"
              disabled={loading}
              className="flex h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60 whitespace-nowrap"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              <span>{loading ? 'กำลังค้นหา...' : 'ค้นหา'}</span>
            </button>
          </div>

          {mediaFile && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 dark:border-sky-500/30 dark:bg-sky-500/10">
              <div className="flex min-w-0 items-center gap-2.5">
                {mediaFile.kind === 'image' && mediaFile.previewUrl ? (
                  <img
                    src={mediaFile.previewUrl}
                    alt={mediaFile.name}
                    className="h-9 w-9 rounded-lg object-cover"
                  />
                ) : (
                  <FileAudio className="h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {mediaFile.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    พร้อมใช้ค้นหารายการที่เกี่ยวข้องจากไฟล์ที่แนบ
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMediaFile(null)}
                aria-label="ลบไฟล์แนบ"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-white dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">ลองค้นหา:</span>
            {SAMPLE_QUERIES.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setQuery(sample);
                  void runSearch(sample);
                }}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-indigo-500/20 dark:hover:text-indigo-200"
              >
                {sample}
              </button>
            ))}
          </div>
        </form>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
          >
            {error}
          </p>
        )}
      </section>

      {hasSearched && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111A2E]">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              ผลการค้นหาที่ตรงที่สุด ({results.length} รายการ)
            </h3>
            {searchedCount !== null && !loading && (
              <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                ค้นหาจากข้อมูลทั้งหมด {searchedCount} รายการ
              </p>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
              <span>กำลังค้นหารายการที่เกี่ยวข้องที่สุด...</span>
            </div>
          ) : results.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              ไม่พบรายการที่ใกล้เคียง กรุณาลองใช้คำค้นอื่น
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {results.map((item) => {
                const Icon =
                  item.kind === 'mission'
                    ? CalendarCheck
                    : item.kind === 'transaction'
                    ? Wallet
                    : Target;
                const kindLabel =
                  item.kind === 'mission'
                    ? 'ภารกิจ'
                    : item.kind === 'transaction'
                    ? 'การเงิน'
                    : 'เป้าหมายออม';

                return (
                  <div
                    key={`${item.kind}-${item.id}`}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-indigo-600 dark:bg-slate-800 dark:text-indigo-400">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {kindLabel} · {item.subtitle} · {item.meta}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3 pl-13 sm:pl-0">
                      <p className="text-xs font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
                        ตรงกัน {item.matchPercent}%
                      </p>
                      <button
                        type="button"
                        onClick={() => handleJump(item.kind)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        เปิดดู
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
