import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { getGeminiClient } from './src/lib/gemini.ts';
import { LruVectorCache, SlidingWindowRateLimiter } from './src/lib/rateLimit.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  appendChatMessage,
  clearChatMessagesForUser,
  deleteMissionByClientId,
  deleteSavingsGoalByClientId,
  deleteTransactionByClientId,
  getCachedEmbeddings,
  getOrCreateUser,
  loadWorkspaceForUser,
  resetWorkspaceForUser,
  syncFullWorkspace,
  updateDismissedAlertIds,
  upsertBudgetPlan,
  upsertCachedEmbeddings,
  upsertMission,
  upsertSavingsGoal,
  upsertTransaction,
} from './src/db/queries.ts';
import { ALL_TRANSACTION_CATEGORIES, MISSION_CATEGORIES } from './src/utils/constants.ts';
import { formatCurrencyTHB, formatThaiDateShort } from './src/utils/lifeStats.ts';
import { rankBySimilarity } from './src/utils/similarity.ts';
import type { BudgetPlan, Mission, SavingsGoal, Transaction } from './src/types/app.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getCliArg(name: string): string | undefined {
  const args = process.argv.slice(2);
  const flag = `--${name}`;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === flag && args[i + 1]) {
      return args[i + 1];
    }
    if (arg?.startsWith(`${flag}=`)) {
      return arg.slice(flag.length + 1);
    }
  }
  return undefined;
}

const cliPort = Number(getCliArg('port'));
const PORT = Number.isFinite(cliPort) && cliPort > 0 ? cliPort : Number(process.env['PORT'] || 3000);
const HOST = getCliArg('host') || '0.0.0.0';
const isProduction = process.env['NODE_ENV'] === 'production';

const ALLOWED_CHAT_MODELS = new Set(['gemini-helium', 'gemini-3.5-flash-lite']);

const PERSONA_INSTRUCTIONS: Record<string, string> = {
  life_coach:
    'คุณคือ "โค้ชจัดการเวลาชีวิต Chivit" ตอบเป็นภาษาไทยที่อบอุ่น ชัดเจน เป็นมิตร และลงมือทำได้จริง ช่วยจัดลำดับความสำคัญภารกิจ บริหารพลังงาน และรักษาสมดุลชีวิตจากข้อมูลของผู้ใช้',
  finance_advisor:
    'คุณคือ "ที่ปรึกษาการเงินส่วนบุคคล Chivit" ตอบเป็นภาษาไทยอย่างเข้าใจง่าย เน้นการวางแผนงบประมาณ ควบคุมรายจ่าย เพิ่มอัตราการออม และบรรลุเป้าหมายเงินออมระยะยาวจากข้อมูลจริงของผู้ใช้ พร้อมหมายเหตุสั้นๆ ว่าคำแนะนำนี้เป็นการวางแผนเบื้องต้น',
  quick_assistant:
    'คุณคือ "ผู้ช่วยสรุปข้อมูลด่วน Chivit" ตอบเป็นภาษาไทยสั้น กระชับ เป็นหัวข้อย่อยชัดเจน เน้นข้อเท็จจริงและสิ่งที่ต้องทำถัดไปทันที',
};

const ALLOWED_MEDIA_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
]);

const EMBEDDING_MODEL = 'gemini-embedding-2';
const MAX_MEDIA_BYTES = 4 * 1024 * 1024;
const MAX_GUEST_SEARCH_ITEMS = 300;
const EMBED_BATCH_SIZE = 50;

const chatRateLimiter = new SlidingWindowRateLimiter([
  { name: 'chat-min', windowMs: 60_000, maxRequests: 15 },
  { name: 'chat-hour', windowMs: 3_600_000, maxRequests: 120 },
]);

const searchRateLimiter = new SlidingWindowRateLimiter([
  { name: 'search-min', windowMs: 60_000, maxRequests: 20 },
  { name: 'search-hour', windowMs: 3_600_000, maxRequests: 150 },
]);

const memoryVectorCache = new LruVectorCache(600);

function hashEmbeddingText(text: string): string {
  return crypto.createHash('sha256').update(`${EMBEDDING_MODEL}\n${text}`).digest('hex');
}

function getClientRateLimitKey(req: Request, uid?: string): string {
  if (uid) return `uid:${uid}`;
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  return `ip:${ip}`;
}

function enforceRateLimit(
  limiter: SlidingWindowRateLimiter,
  key: string,
  res: Response,
): boolean {
  const result = limiter.check(key);
  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfterSeconds));
    res.status(429).json({
      error: `คุณส่งคำขอบ่อยเกินไป กรุณารอประมาณ ${result.retryAfterSeconds} วินาทีแล้วลองใหม่อีกครั้ง`,
    });
    return false;
  }
  return true;
}

function parseDismissedIdsBody(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        .map((id) => id.trim().slice(0, 120)),
    ),
  ).slice(0, 500);
}

async function tryVerifyOptionalUser(req: Request) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}

function isValidNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

function parseMissionBody(body: Record<string, unknown>, fallbackId?: string): Mission | null {
  const id = isValidNonEmptyString(fallbackId)
    ? fallbackId
    : isValidNonEmptyString(body['id'])
    ? body['id'].trim()
    : '';
  const title = isValidNonEmptyString(body['title']) ? body['title'].trim().slice(0, 200) : '';
  const date = isValidNonEmptyString(body['date']) ? body['date'].trim() : '';
  const durationMinutes = Number(body['durationMinutes']);
  if (!id || !title || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    return null;
  }
  const allowedCategories = new Set(['work', 'health', 'family', 'finance', 'growth']);
  const allowedPriorities = new Set(['urgent', 'high', 'normal']);
  const category = allowedCategories.has(String(body['category'])) ? String(body['category']) : 'work';
  const priority = allowedPriorities.has(String(body['priority'])) ? String(body['priority']) : 'normal';
  return {
    id,
    title,
    description: typeof body['description'] === 'string' ? body['description'].trim().slice(0, 1000) : '',
    date,
    time: typeof body['time'] === 'string' && /^\d{2}:\d{2}$/.test(body['time']) ? body['time'] : '09:00',
    durationMinutes: Math.round(durationMinutes),
    category: category as Mission['category'],
    priority: priority as Mission['priority'],
    completed: Boolean(body['completed']),
    reminderEnabled: body['reminderEnabled'] !== false,
    createdAt: typeof body['createdAt'] === 'string' ? body['createdAt'] : date,
  };
}

function parseTransactionBody(body: Record<string, unknown>, fallbackId?: string): Transaction | null {
  const id = isValidNonEmptyString(fallbackId)
    ? fallbackId
    : isValidNonEmptyString(body['id'])
    ? body['id'].trim()
    : '';
  const amount = Number(body['amount']);
  const date = isValidNonEmptyString(body['date']) ? body['date'].trim() : '';
  const type = body['type'] === 'income' || body['type'] === 'expense' ? body['type'] : null;
  if (!id || !type || !Number.isFinite(amount) || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return null;
  }
  const allowedMethods = new Set(['cash', 'transfer', 'credit', 'wallet']);
  const paymentMethod = allowedMethods.has(String(body['paymentMethod']))
    ? String(body['paymentMethod'])
    : 'wallet';
  return {
    id,
    type,
    category: (isValidNonEmptyString(body['category']) ? body['category'].trim() : type === 'income' ? 'other_income' : 'other_expense') as Transaction['category'],
    amount: Math.round(amount * 100) / 100,
    date,
    note: typeof body['note'] === 'string' ? body['note'].trim().slice(0, 400) : '',
    paymentMethod: paymentMethod as Transaction['paymentMethod'],
    createdAt: typeof body['createdAt'] === 'string' ? body['createdAt'] : date,
  };
}

function parseGoalBody(body: Record<string, unknown>, fallbackId?: string): SavingsGoal | null {
  const id = isValidNonEmptyString(fallbackId)
    ? fallbackId
    : isValidNonEmptyString(body['id'])
    ? body['id'].trim()
    : '';
  const name = isValidNonEmptyString(body['name']) ? body['name'].trim().slice(0, 150) : '';
  const targetAmount = Number(body['targetAmount']);
  const currentAmount = Number(body['currentAmount'] ?? 0);
  const targetDate = isValidNonEmptyString(body['targetDate']) ? body['targetDate'].trim() : '';
  if (!id || !name || !Number.isFinite(targetAmount) || targetAmount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    return null;
  }
  return {
    id,
    name,
    targetAmount,
    currentAmount: Number.isFinite(currentAmount) && currentAmount >= 0 ? currentAmount : 0,
    targetDate,
    color: typeof body['color'] === 'string' && /^#[0-9a-fA-F]{6}$/.test(body['color']) ? body['color'] : '#059669',
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Load authenticated user's full Cloud SQL workspace
  app.get('/api/workspace', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        typeof req.user!.name === 'string' ? req.user!.name : '',
      );
      const workspace = await loadWorkspaceForUser(user.id);
      res.json({
        user: { uid: user.uid, email: user.email, displayName: user.displayName },
        ...workspace,
      });
    } catch (error) {
      console.error('GET /api/workspace failed:', error);
      res.status(500).json({ error: 'ไม่สามารถโหลดข้อมูลจากฐานข้อมูลได้' });
    }
  });

  // Sync / seed local workspace into Cloud SQL
  app.post('/api/workspace/sync', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        typeof req.user!.name === 'string' ? req.user!.name : '',
      );
      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawMissions = Array.isArray(body['missions']) ? body['missions'] : [];
      const rawTxs = Array.isArray(body['transactions']) ? body['transactions'] : [];
      const rawGoals = Array.isArray(body['savingsGoals']) ? body['savingsGoals'] : [];
      const rawBudget = (body['budgetPlan'] ?? {}) as Record<string, unknown>;

      const validMissions = rawMissions
        .slice(0, 500)
        .map((m) => parseMissionBody((m ?? {}) as Record<string, unknown>))
        .filter((x): x is Mission => Boolean(x));

      const validTxs = rawTxs
        .slice(0, 1000)
        .map((t) => parseTransactionBody((t ?? {}) as Record<string, unknown>))
        .filter((x): x is Transaction => Boolean(x));

      const validGoals = rawGoals
        .slice(0, 100)
        .map((g) => parseGoalBody((g ?? {}) as Record<string, unknown>))
        .filter((x): x is SavingsGoal => Boolean(x));

      const budgetPlan: BudgetPlan = {
        monthlyIncomeTarget: Math.max(0, Number(rawBudget['monthlyIncomeTarget']) || 0),
        monthlySavingsGoal: Math.max(0, Number(rawBudget['monthlySavingsGoal']) || 0),
        categoryLimits:
          rawBudget['categoryLimits'] && typeof rawBudget['categoryLimits'] === 'object'
            ? (rawBudget['categoryLimits'] as BudgetPlan['categoryLimits'])
            : {
                food: 8000,
                transport: 3500,
                housing: 12500,
                shopping: 4500,
                health_exp: 2500,
                entertainment: 3000,
                saving_transfer: 15000,
                other_expense: 2000,
              },
      };

      await syncFullWorkspace(user.id, {
        missions: validMissions,
        transactions: validTxs,
        budgetPlan,
        savingsGoals: validGoals,
        dismissedAlertIds: Array.isArray(body['dismissedAlertIds'])
          ? parseDismissedIdsBody(body['dismissedAlertIds'])
          : undefined,
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('POST /api/workspace/sync failed:', error);
      res.status(500).json({ error: 'ซิงก์ข้อมูลขึ้นบัญชีไม่สำเร็จ' });
    }
  });

  // Reset authenticated user's Cloud SQL workspace back to starter sample data
  app.post('/api/workspace/reset', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        typeof req.user!.name === 'string' ? req.user!.name : '',
      );
      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawMissions = Array.isArray(body['missions']) ? body['missions'] : [];
      const rawTxs = Array.isArray(body['transactions']) ? body['transactions'] : [];
      const rawGoals = Array.isArray(body['savingsGoals']) ? body['savingsGoals'] : [];
      const rawBudget = (body['budgetPlan'] ?? {}) as Record<string, unknown>;

      const validMissions = rawMissions
        .slice(0, 500)
        .map((m) => parseMissionBody((m ?? {}) as Record<string, unknown>))
        .filter((x): x is Mission => Boolean(x));
      const validTxs = rawTxs
        .slice(0, 1000)
        .map((t) => parseTransactionBody((t ?? {}) as Record<string, unknown>))
        .filter((x): x is Transaction => Boolean(x));
      const validGoals = rawGoals
        .slice(0, 100)
        .map((g) => parseGoalBody((g ?? {}) as Record<string, unknown>))
        .filter((x): x is SavingsGoal => Boolean(x));

      const budgetPlan: BudgetPlan = {
        monthlyIncomeTarget: Math.max(0, Number(rawBudget['monthlyIncomeTarget']) || 0),
        monthlySavingsGoal: Math.max(0, Number(rawBudget['monthlySavingsGoal']) || 0),
        categoryLimits:
          rawBudget['categoryLimits'] && typeof rawBudget['categoryLimits'] === 'object'
            ? (rawBudget['categoryLimits'] as BudgetPlan['categoryLimits'])
            : {
                food: 8000,
                transport: 3500,
                housing: 12500,
                shopping: 4500,
                health_exp: 2500,
                entertainment: 3000,
                saving_transfer: 15000,
                other_expense: 2000,
              },
      };

      await resetWorkspaceForUser(user.id, {
        missions: validMissions,
        transactions: validTxs,
        budgetPlan,
        savingsGoals: validGoals,
        dismissedAlertIds: [],
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('POST /api/workspace/reset failed:', error);
      res.status(500).json({ error: 'รีเซ็ตข้อมูลในบัญชีไม่สำเร็จ' });
    }
  });

  // Sync dismissed mission alerts
  app.put('/api/alerts/dismissed', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const ids = parseDismissedIdsBody(body['ids']);
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      await updateDismissedAlertIds(user.id, ids);
      res.json({ ok: true, dismissedAlertIds: ids });
    } catch (error) {
      console.error('PUT /api/alerts/dismissed failed:', error);
      res.status(500).json({ error: 'บันทึกสถานะการซ่อนแจ้งเตือนไม่สำเร็จ' });
    }
  });

  // Missions CRUD
  app.put('/api/missions/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = parseMissionBody((req.body ?? {}) as Record<string, unknown>, req.params['id']);
      if (!parsed) {
        res.status(400).json({ error: 'ข้อมูลภารกิจไม่ถูกต้อง' });
        return;
      }
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      await upsertMission(user.id, parsed);
      res.json({ ok: true, mission: parsed });
    } catch (error) {
      console.error('PUT /api/missions/:id failed:', error);
      res.status(500).json({ error: 'บันทึกภารกิจไม่สำเร็จ' });
    }
  });

  app.delete('/api/missions/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      await deleteMissionByClientId(user.id, String(req.params['id']));
      res.json({ ok: true });
    } catch (error) {
      console.error('DELETE /api/missions/:id failed:', error);
      res.status(500).json({ error: 'ลบภารกิจไม่สำเร็จ' });
    }
  });

  // Transactions CRUD
  app.put('/api/transactions/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = parseTransactionBody((req.body ?? {}) as Record<string, unknown>, req.params['id']);
      if (!parsed) {
        res.status(400).json({ error: 'ข้อมูลรายรับ-รายจ่ายไม่ถูกต้อง' });
        return;
      }
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      await upsertTransaction(user.id, parsed);
      res.json({ ok: true, transaction: parsed });
    } catch (error) {
      console.error('PUT /api/transactions/:id failed:', error);
      res.status(500).json({ error: 'บันทึกรายการการเงินไม่สำเร็จ' });
    }
  });

  app.delete('/api/transactions/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      await deleteTransactionByClientId(user.id, String(req.params['id']));
      res.json({ ok: true });
    } catch (error) {
      console.error('DELETE /api/transactions/:id failed:', error);
      res.status(500).json({ error: 'ลบรายการการเงินไม่สำเร็จ' });
    }
  });

  // Budget Plan upsert
  app.put('/api/budget', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const plan: BudgetPlan = {
        monthlyIncomeTarget: Math.max(0, Number(body['monthlyIncomeTarget']) || 0),
        monthlySavingsGoal: Math.max(0, Number(body['monthlySavingsGoal']) || 0),
        categoryLimits:
          body['categoryLimits'] && typeof body['categoryLimits'] === 'object'
            ? (body['categoryLimits'] as BudgetPlan['categoryLimits'])
            : ({} as BudgetPlan['categoryLimits']),
      };
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      await upsertBudgetPlan(user.id, plan);
      res.json({ ok: true });
    } catch (error) {
      console.error('PUT /api/budget failed:', error);
      res.status(500).json({ error: 'บันทึกแผนงบประมาณไม่สำเร็จ' });
    }
  });

  // Savings Goals CRUD
  app.put('/api/goals/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = parseGoalBody((req.body ?? {}) as Record<string, unknown>, req.params['id']);
      if (!parsed) {
        res.status(400).json({ error: 'ข้อมูลเป้าหมายการออมไม่ถูกต้อง' });
        return;
      }
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      await upsertSavingsGoal(user.id, parsed);
      res.json({ ok: true, goal: parsed });
    } catch (error) {
      console.error('PUT /api/goals/:id failed:', error);
      res.status(500).json({ error: 'บันทึกเป้าหมายการออมไม่สำเร็จ' });
    }
  });

  app.delete('/api/goals/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      await deleteSavingsGoalByClientId(user.id, String(req.params['id']));
      res.json({ ok: true });
    } catch (error) {
      console.error('DELETE /api/goals/:id failed:', error);
      res.status(500).json({ error: 'ลบเป้าหมายการออมไม่สำเร็จ' });
    }
  });

  // Clear saved chat history
  app.delete('/api/chat/history', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      await clearChatMessagesForUser(user.id);
      res.json({ ok: true });
    } catch (error) {
      console.error('DELETE /api/chat/history failed:', error);
      res.status(500).json({ error: 'ล้างประวัติแชทไม่สำเร็จ' });
    }
  });

  // Multi-turn Gemini Chatbot (gemini-helium / gemini-3.5-flash-lite) with rate limit
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const decoded = await tryVerifyOptionalUser(req);
      const rateKey = getClientRateLimitKey(req, decoded?.uid);
      if (!enforceRateLimit(chatRateLimiter, rateKey, res)) return;

      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawMessage = typeof body['message'] === 'string' ? body['message'].trim() : '';
      if (!rawMessage) {
        res.status(400).json({ error: 'กรุณาพิมพ์ข้อความก่อนส่ง' });
        return;
      }

      const requestedModel = typeof body['model'] === 'string' ? body['model'] : 'gemini-helium';
      const model = ALLOWED_CHAT_MODELS.has(requestedModel) ? requestedModel : 'gemini-helium';
      const personaKey =
        typeof body['persona'] === 'string' && body['persona'] in PERSONA_INSTRUCTIONS
          ? body['persona']
          : 'life_coach';

      const contextSummary =
        typeof body['contextSummary'] === 'string' ? body['contextSummary'].slice(0, 4000) : '';

      const rawHistory = Array.isArray(body['history']) ? body['history'].slice(-16) : [];
      const historyInput: Array<
        | { type: 'user_input'; content: Array<{ type: 'text'; text: string }> }
        | { type: 'model_output'; content: Array<{ type: 'text'; text: string }> }
      > = [];

      for (const turn of rawHistory) {
        if (!turn || typeof turn !== 'object') continue;
        const t = turn as { role?: unknown; content?: unknown };
        const text = typeof t.content === 'string' ? t.content.trim().slice(0, 3000) : '';
        if (!text) continue;
        if (t.role === 'user') {
          historyInput.push({ type: 'user_input', content: [{ type: 'text', text }] });
        } else if (t.role === 'assistant') {
          historyInput.push({ type: 'model_output', content: [{ type: 'text', text }] });
        }
      }

      historyInput.push({
        type: 'user_input',
        content: [{ type: 'text', text: rawMessage.slice(0, 4000) }],
      });

      const systemInstruction = `${PERSONA_INSTRUCTIONS[personaKey]}${
        contextSummary ? `\n\nข้อมูลสรุปปัจจุบันของผู้ใช้สำหรับอ้างอิง:\n${contextSummary}` : ''
      }`;

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model,
        input: historyInput,
        system_instruction: systemInstruction,
        generation_config:
          model === 'gemini-3.5-flash-lite'
            ? { thinking_level: 'minimal' }
            : { thinking_level: 'low' },
        store: false,
      });

      const replyText = interaction.output_text?.trim() || 'ขออภัย ระบบไม่สามารถสร้างคำตอบได้ในขณะนี้';

      if (decoded) {
        try {
          const user = await getOrCreateUser(decoded.uid, decoded.email ?? '');
          await appendChatMessage(user.id, 'user', rawMessage.slice(0, 4000), model, personaKey);
          await appendChatMessage(user.id, 'assistant', replyText, model, personaKey);
        } catch (dbErr) {
          console.error('Failed to persist chat turn:', dbErr);
        }
      }

      res.json({ reply: replyText, model, persona: personaKey });
    } catch (error) {
      console.error('POST /api/ai/chat failed:', error);
      res.status(502).json({ error: 'ไม่สามารถเชื่อมต่อผู้ช่วยอัจฉริยะได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง' });
    }
  });

  // Smart Search & Multimodal Match using gemini-embedding-2 with persistent & LRU vector cache
  app.post('/api/ai/search', async (req: Request, res: Response) => {
    try {
      const decoded = await tryVerifyOptionalUser(req);
      const rateKey = getClientRateLimitKey(req, decoded?.uid);
      if (!enforceRateLimit(searchRateLimiter, rateKey, res)) return;

      const body = (req.body ?? {}) as Record<string, unknown>;
      const queryText = typeof body['query'] === 'string' ? body['query'].trim() : '';
      const rawMedia = body['media'] as { data?: unknown; mimeType?: unknown } | undefined;
      const hasMedia =
        rawMedia &&
        typeof rawMedia.data === 'string' &&
        rawMedia.data.length > 0 &&
        typeof rawMedia.mimeType === 'string' &&
        ALLOWED_MEDIA_MIMES.has(rawMedia.mimeType);

      if (!queryText && !hasMedia) {
        res.status(400).json({ error: 'กรุณาพิมพ์คำค้นหา หรือแนบไฟล์รูปภาพ/เสียง' });
        return;
      }

      let cleanedMediaBase64 = '';
      if (hasMedia && rawMedia) {
        cleanedMediaBase64 = String(rawMedia.data).replace(/^data:[^;]+;base64,/, '');
        const estimatedBytes = Math.ceil((cleanedMediaBase64.length * 3) / 4);
        if (estimatedBytes > MAX_MEDIA_BYTES) {
          res.status(413).json({ error: 'ไฟล์แนบมีขนาดใหญ่เกิน 4 MB กรุณาลดขนาดไฟล์แล้วลองใหม่' });
          return;
        }
      }

      type SearchableCandidate = {
        id: string;
        kind: string;
        title: string;
        subtitle: string;
        text: string;
        meta: string;
      };

      let validItems: SearchableCandidate[] = [];
      let ownerKey = 'guest';
      let useDbCache = false;

      if (decoded) {
        const user = await getOrCreateUser(decoded.uid, decoded.email ?? '');
        ownerKey = `user:${user.id}`;
        useDbCache = true;
        const workspace = await loadWorkspaceForUser(user.id);

        const missionItems: SearchableCandidate[] = workspace.missions.map((m) => ({
          id: m.id,
          kind: 'mission',
          title: m.title,
          subtitle: `${MISSION_CATEGORIES[m.category]?.label ?? m.category} · ${formatThaiDateShort(m.date)} ${m.time} น.`,
          meta: m.completed ? 'เสร็จแล้ว' : 'ยังไม่เสร็จ',
          text: `ภารกิจ: ${m.title}. รายละเอียด: ${m.description}. หมวดหมู่: ${MISSION_CATEGORIES[m.category]?.label ?? m.category}. วันที่: ${m.date}`.slice(0, 600),
        }));

        const txItems: SearchableCandidate[] = workspace.transactions.map((tx) => {
          const catLabel = ALL_TRANSACTION_CATEGORIES[tx.category]?.label ?? tx.category;
          return {
            id: tx.id,
            kind: 'transaction',
            title: tx.note || catLabel,
            subtitle: `${catLabel} · ${formatThaiDateShort(tx.date)}`,
            meta: formatCurrencyTHB(tx.type === 'income' ? tx.amount : -tx.amount, true),
            text: `${tx.type === 'income' ? 'รายรับ' : 'รายจ่าย'}: ${tx.note || catLabel}. หมวดหมู่: ${catLabel}. จำนวนเงิน: ${tx.amount} บาท. วันที่: ${tx.date}`.slice(0, 600),
          };
        });

        const goalItems: SearchableCandidate[] = workspace.savingsGoals.map((g) => ({
          id: g.id,
          kind: 'goal',
          title: g.name,
          subtitle: `เป้าหมายการออม · กำหนด ${formatThaiDateShort(g.targetDate)}`,
          meta: `${formatCurrencyTHB(g.currentAmount)} / ${formatCurrencyTHB(g.targetAmount)}`,
          text: `เป้าหมายเงินออม: ${g.name}. เก็บแล้ว ${g.currentAmount} จาก ${g.targetAmount} บาท. กำหนด ${g.targetDate}`.slice(0, 600),
        }));

        validItems = [...missionItems, ...txItems, ...goalItems];
      } else {
        const rawItems = Array.isArray(body['items']) ? body['items'].slice(0, MAX_GUEST_SEARCH_ITEMS) : [];
        validItems = rawItems
          .filter((it): it is { id: string; kind: string; title: string; subtitle: string; text: string; meta?: string } => {
            return Boolean(
              it &&
                typeof it === 'object' &&
                typeof (it as { id?: unknown }).id === 'string' &&
                typeof (it as { text?: unknown }).text === 'string',
            );
          })
          .map((it) => ({
            id: it.id,
            kind: it.kind,
            title: it.title,
            subtitle: it.subtitle,
            text: it.text.slice(0, 600),
            meta: typeof it.meta === 'string' ? it.meta : '',
          }));
      }

      if (validItems.length === 0) {
        res.json({ results: [] });
        return;
      }

      // Compute hashes and resolve cached vectors (memory LRU -> DB cache)
      const itemsWithHash = validItems.map((item) => ({
        item,
        hash: hashEmbeddingText(item.text),
      }));
      const uniqueHashes = Array.from(new Set(itemsWithHash.map((x) => x.hash)));
      const resolvedVectors = new Map<string, number[]>();
      const missingForMemory: string[] = [];

      for (const h of uniqueHashes) {
        const memVec = memoryVectorCache.get(`${ownerKey}:${h}`);
        if (memVec) {
          resolvedVectors.set(h, memVec);
        } else {
          missingForMemory.push(h);
        }
      }

      let missingForApi = missingForMemory;
      if (useDbCache && missingForMemory.length > 0) {
        const dbVectors = await getCachedEmbeddings(ownerKey, missingForMemory, EMBEDDING_MODEL);
        missingForApi = [];
        for (const h of missingForMemory) {
          const vec = dbVectors.get(h);
          if (vec) {
            resolvedVectors.set(h, vec);
            memoryVectorCache.set(`${ownerKey}:${h}`, vec);
          } else {
            missingForApi.push(h);
          }
        }
      }

      const ai = getGeminiClient();

      // Build query content (supports text, image, or audio)
      const queryParts: Array<string | { inlineData: { data: string; mimeType: string } }> = [];
      if (queryText) {
        queryParts.push(queryText.slice(0, 800));
      }
      if (hasMedia && rawMedia && cleanedMediaBase64) {
        queryParts.push({
          inlineData: {
            data: cleanedMediaBase64,
            mimeType: String(rawMedia.mimeType),
          },
        });
      }

      const queryVectorPromise = (async () => {
        if (!hasMedia && queryText) {
          const qHash = hashEmbeddingText(`query:${queryText.slice(0, 800)}`);
          const cachedQuery = memoryVectorCache.get(`q:${ownerKey}:${qHash}`);
          if (cachedQuery) return cachedQuery;
          const qRes = await ai.models.embedContent({
            model: EMBEDDING_MODEL,
            contents: queryText.slice(0, 800),
          });
          const vec = qRes.embeddings?.[0]?.values ?? [];
          if (vec.length > 0) {
            memoryVectorCache.set(`q:${ownerKey}:${qHash}`, vec);
          }
          return vec;
        }
        const qRes = await ai.models.embedContent({
          model: EMBEDDING_MODEL,
          contents: queryParts.length === 1 ? queryParts[0] : queryParts,
        });
        return qRes.embeddings?.[0]?.values ?? [];
      })();

      // Map missing hashes back to one representative text each
      const hashToText = new Map<string, string>();
      for (const entry of itemsWithHash) {
        if (!hashToText.has(entry.hash)) {
          hashToText.set(entry.hash, entry.item.text);
        }
      }

      const newlyComputed: Array<{ contentHash: string; vector: number[] }> = [];
      const embedMissingPromise = (async () => {
        for (let i = 0; i < missingForApi.length; i += EMBED_BATCH_SIZE) {
          const hashBatch = missingForApi.slice(i, i + EMBED_BATCH_SIZE);
          const textBatch = hashBatch.map((h) => hashToText.get(h) ?? '');
          const embedRes = await ai.models.embedContent({
            model: EMBEDDING_MODEL,
            contents: textBatch,
          });
          const vectors = embedRes.embeddings ?? [];
          hashBatch.forEach((h, idx) => {
            const vec = vectors[idx]?.values ?? [];
            if (vec.length > 0) {
              resolvedVectors.set(h, vec);
              memoryVectorCache.set(`${ownerKey}:${h}`, vec);
              newlyComputed.push({ contentHash: h, vector: vec });
            }
          });
        }
      })();

      const [queryVector] = await Promise.all([queryVectorPromise, embedMissingPromise]);

      if (useDbCache && newlyComputed.length > 0) {
        void upsertCachedEmbeddings(ownerKey, newlyComputed, EMBEDDING_MODEL);
      }

      if (queryVector.length === 0) {
        res.status(502).json({ error: 'ไม่สามารถประมวลผลคำค้นหาได้ กรุณาลองใหม่อีกครั้ง' });
        return;
      }

      const candidates = itemsWithHash
        .map(({ item, hash }) => ({
          item,
          vector: resolvedVectors.get(hash) ?? [],
        }))
        .filter((c) => c.vector.length > 0);

      const ranked = rankBySimilarity(queryVector, candidates, 15);
      res.json({
        results: ranked.map(({ item, matchPercent }) => ({
          id: item.id,
          kind: item.kind,
          title: item.title,
          subtitle: item.subtitle,
          meta: item.meta,
          matchPercent,
        })),
        searchedCount: validItems.length,
      });
    } catch (error) {
      console.error('POST /api/ai/search failed:', error);
      res.status(502).json({ error: 'ไม่สามารถค้นหาอัจฉริยะได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง' });
    }
  });

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found' });
  });

  // Error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env['DISABLE_HMR'] === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ...(disableHmr ? { hmr: false, ws: false, watch: null } : {}),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`Chivit server running on http://${HOST}:${PORT}`);
  });
  server.on('error', (err) => {
    console.error(`Failed to listen on ${HOST}:${PORT}:`, err);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
