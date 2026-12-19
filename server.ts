import express, { type NextFunction, type Request, type Response } from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { getGeminiClient } from './src/lib/gemini.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  appendChatMessage,
  clearChatMessagesForUser,
  deleteMissionByClientId,
  deleteSavingsGoalByClientId,
  deleteTransactionByClientId,
  getOrCreateUser,
  loadWorkspaceForUser,
  syncFullWorkspace,
  upsertBudgetPlan,
  upsertMission,
  upsertSavingsGoal,
  upsertTransaction,
} from './src/db/queries.ts';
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
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('POST /api/workspace/sync failed:', error);
      res.status(500).json({ error: 'ซิงก์ข้อมูลขึ้นฐานข้อมูลไม่สำเร็จ' });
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

  // Multi-turn Gemini Chatbot (gemini-helium / gemini-3.5-flash-lite)
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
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

      // Save to Cloud SQL when user is signed in
      const decoded = await tryVerifyOptionalUser(req);
      if (decoded) {
        try {
          const user = await getOrCreateUser(decoded.uid, decoded.email ?? '');
          await appendChatMessage(user.id, 'user', rawMessage.slice(0, 4000), model, personaKey);
          await appendChatMessage(user.id, 'assistant', replyText, model, personaKey);
        } catch (dbErr) {
          console.error('Failed to persist chat turn to Cloud SQL:', dbErr);
        }
      }

      res.json({ reply: replyText, model, persona: personaKey });
    } catch (error) {
      console.error('POST /api/ai/chat failed:', error);
      const errMsg = error instanceof Error ? error.message : 'ไม่สามารถเชื่อมต่อผู้ช่วย Gemini ได้';
      res.status(502).json({ error: errMsg });
    }
  });

  // Smart Search & Multimodal Match using gemini-embedding-2 + cosine similarity
  app.post('/api/ai/search', async (req: Request, res: Response) => {
    try {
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

      const rawItems = Array.isArray(body['items']) ? body['items'].slice(0, 60) : [];
      const validItems = rawItems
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

      if (validItems.length === 0) {
        res.json({ results: [] });
        return;
      }

      const ai = getGeminiClient();

      // Build query content (supports text, image, or audio!)
      const queryParts: Array<string | { inlineData: { data: string; mimeType: string } }> = [];
      if (queryText) {
        queryParts.push(queryText.slice(0, 800));
      }
      if (hasMedia && rawMedia) {
        const cleanedBase64 = String(rawMedia.data).replace(/^data:[^;]+;base64,/, '');
        queryParts.push({
          inlineData: {
            data: cleanedBase64,
            mimeType: String(rawMedia.mimeType),
          },
        });
      }

      const [queryEmbedRes, itemEmbedRes] = await Promise.all([
        ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents: queryParts.length === 1 ? queryParts[0] : queryParts,
        }),
        ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents: validItems.map((item) => item.text),
        }),
      ]);

      const queryVector = queryEmbedRes.embeddings?.[0]?.values ?? [];
      const itemEmbeddings = itemEmbedRes.embeddings ?? [];

      if (queryVector.length === 0 || itemEmbeddings.length === 0) {
        res.status(502).json({ error: 'ไม่สามารถสร้างเวกเตอร์ค้นหาได้ กรุณาลองใหม่อีกครั้ง' });
        return;
      }

      const candidates = validItems
        .map((item, idx) => ({
          item,
          vector: itemEmbeddings[idx]?.values ?? [],
        }))
        .filter((c) => c.vector.length > 0);

      const ranked = rankBySimilarity(queryVector, candidates, 12);
      res.json({
        results: ranked.map(({ item, score, matchPercent }) => ({
          ...item,
          score,
          matchPercent,
        })),
      });
    } catch (error) {
      console.error('POST /api/ai/search failed:', error);
      const errMsg = error instanceof Error ? error.message : 'ไม่สามารถค้นหาอัจฉริยะได้ในขณะนี้';
      res.status(502).json({ error: errMsg });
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
