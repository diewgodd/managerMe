import { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, RotateCcw, Send, Trash2, User } from 'lucide-react';
import { auth, authFetch } from '../lib/firebase';
import type { BudgetPlan, Mission, SavingsGoal, Transaction } from '../types/app';
import {
  buildYearlySummary,
  formatCurrencyTHB,
  getMissionAlerts,
} from '../utils/lifeStats';
import { SafeMarkdown } from './SafeMarkdown';

export interface ChatEntry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  modelUsed: string;
  persona: string;
  createdAt: string;
}

interface AssistantViewProps {
  today: Date;
  missions: Mission[];
  transactions: Transaction[];
  budgetPlan: BudgetPlan;
  savingsGoals: SavingsGoal[];
  messages: ChatEntry[];
  isSignedIn: boolean;
  onAddMessages: (entries: ChatEntry[]) => void;
  onClearMessages: () => void;
}

const PERSONAS = [
  { id: 'life_coach', label: 'โค้ชเวลาชีวิต' },
  { id: 'finance_advisor', label: 'ที่ปรึกษาการเงิน' },
  { id: 'quick_assistant', label: 'สรุปด่วน' },
] as const;

const PERSONA_LABELS: Record<string, string> = {
  life_coach: 'โค้ชเวลาชีวิต',
  finance_advisor: 'ที่ปรึกษาการเงิน',
  quick_assistant: 'สรุปด่วน',
};

const MODELS = [
  { id: 'gemini-helium', label: 'โหมดสมดุล' },
  { id: 'gemini-3.5-flash-lite', label: 'โหมดตอบเร็ว' },
] as const;

const QUICK_PROMPTS = [
  'สรุปภารกิจสำคัญที่ต้องรีบทำในสัปดาห์นี้ให้หน่อย',
  'วิเคราะห์รายรับ-รายจ่ายเดือนนี้ และแนะนำวิธีออมเงินเพิ่ม',
  'ช่วยจัดตารางเวลาทำงานและพักผ่อนสำหรับวันนี้',
  'เป้าหมายเงินออมทั้งหมดของฉันจะสำเร็จเร็วขึ้นได้อย่างไร?',
];

export function AssistantView({
  today,
  missions,
  transactions,
  budgetPlan,
  savingsGoals,
  messages,
  isSignedIn,
  onAddMessages,
  onClearMessages,
}: AssistantViewProps) {
  const [input, setInput] = useState('');
  const [persona, setPersona] = useState<string>('life_coach');
  const [model, setModel] = useState<string>('gemini-helium');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [failedMessage, setFailedMessage] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending, error]);

  const buildContextSummary = () => {
    const yearSummary = buildYearlySummary(today.getFullYear(), transactions, missions);
    const cur = yearSummary[today.getMonth()];
    const alerts = getMissionAlerts(missions, today, []);
    const pendingList = [...alerts.overdue, ...alerts.today, ...alerts.upcoming]
      .slice(0, 6)
      .map((m) => `- ${m.title} (${m.date} ${m.time}, ${m.priority})`)
      .join('\n');
    const goalsList = savingsGoals
      .map((g) => `- ${g.name}: ${formatCurrencyTHB(g.currentAmount)} / ${formatCurrencyTHB(g.targetAmount)} (เป้า ${g.targetDate})`)
      .join('\n');

    return [
      `เดือนปัจจุบัน: รายรับ ${formatCurrencyTHB(cur.income)}, รายจ่าย ${formatCurrencyTHB(cur.expense)}, คงเหลือ ${formatCurrencyTHB(cur.net)}`,
      `เป้าออมรายเดือน: ${formatCurrencyTHB(budgetPlan.monthlySavingsGoal)}`,
      `ภารกิจสำเร็จเดือนนี้: ${cur.missionsCompleted}/${cur.missionsTotal} (${cur.completionRate}%)`,
      pendingList ? `ภารกิจเร่งด่วน:\n${pendingList}` : '',
      goalsList ? `เป้าหมายเงินออม:\n${goalsList}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleSend = async (overrideText?: string, isRetry = false) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;

    if (!isRetry) {
      setInput('');
      const userMsg: ChatEntry = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: text,
        modelUsed: model,
        persona,
        createdAt: new Date().toISOString(),
      };
      onAddMessages([userMsg]);
    }

    setError('');
    setFailedMessage(null);
    setSending(true);

    try {
      const historySource = isRetry
        ? messages.slice(0, -1).slice(-12)
        : messages.slice(-12);

      const payload = {
        message: text,
        model,
        persona,
        contextSummary: buildContextSummary(),
        history: historySource.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      };

      const res =
        isSignedIn && auth.currentUser
          ? await authFetch('/api/ai/chat', {
              method: 'POST',
              body: JSON.stringify(payload),
            })
          : await fetch('/api/ai/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถส่งข้อความได้');
      }

      onAddMessages([
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          modelUsed: data.model || model,
          persona: data.persona || persona,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อผู้ช่วยอัจฉริยะ');
      setFailedMessage(text);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSend();
  };

  return (
    <div className="flex h-[calc(100vh-136px)] min-h-[520px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111A2E]">
      {/* Header Controls */}
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              ผู้ช่วยอัจฉริยะ Chivit
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isSignedIn ? 'บันทึกประวัติการสนทนาไว้ในบัญชีของคุณอัตโนมัติ' : 'เข้าสู่ระบบด้วย Google เพื่อซิงก์ประวัติแชทข้ามอุปกรณ์'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {PERSONAS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPersona(p.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  persona === p.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            aria-label="เลือกรูปแบบการตอบ"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setError('');
                setFailedMessage(null);
                onClearMessages();
              }}
              aria-label="ล้างประวัติการสนทนา"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Message Thread */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Bot className="h-6 w-6" />
            </div>
            <p className="text-base font-bold text-slate-900 dark:text-white">
              ถามได้ทั้งเรื่องเวลาชีวิต ภารกิจ และการเงิน
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              ผู้ช่วยจะอ้างอิงยอดรายรับ-รายจ่าย เป้าหมาย และภารกิจปัจจุบันของคุณเพื่อแนะนำให้ตรงจุด
            </p>
            <div className="mt-5 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void handleSend(prompt)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/15"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
                  <Bot className="h-4 w-4" />
                </div>
              )}

              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-sm leading-relaxed text-white whitespace-pre-wrap'
                    : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100'
                }`}
              >
                {msg.role === 'assistant' ? (
                  <>
                    <SafeMarkdown content={msg.content} />
                    <p className="mt-2 text-[10px] font-medium text-slate-400">
                      {PERSONA_LABELS[msg.persona] ?? 'ผู้ช่วย Chivit'}
                    </p>
                  </>
                ) : (
                  msg.content
                )}
              </div>

              {msg.role === 'user' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))
        )}

        {sending && (
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-400">
              กำลังคิดคำตอบจากข้อมูลของคุณ...
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
          >
            <span>{error}</span>
            {failedMessage && !sending && (
              <button
                type="button"
                onClick={() => void handleSend(failedMessage, true)}
                className="flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>ลองส่งใหม่</span>
              </button>
            )}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-slate-200 px-4 py-3.5 dark:border-slate-800"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="พิมพ์คำถามเรื่องเวลาชีวิต ภารกิจ หรือการเงิน..."
          aria-label="ข้อความถึงผู้ช่วย AI"
          className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="flex h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">ส่งข้อความ</span>
        </button>
      </form>
    </div>
  );
}
