import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  budgetPlans,
  chatMessages,
  embeddingCache,
  missions,
  savingsGoals,
  transactions,
  users,
} from './schema.ts';
import type {
  BudgetPlan,
  Mission,
  SavingsGoal,
  Transaction,
} from '../types/app.ts';

function toNumericStr(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return (Math.round(safe * 100) / 100).toFixed(2);
}

function fromNumeric(value: string | number | null | undefined): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function parseDismissedIds(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.length > 0).slice(0, 500);
  } catch {
    return [];
  }
}

export async function getOrCreateUser(uid: string, email: string, displayName = '') {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email, displayName })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, displayName },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function loadWorkspaceForUser(userId: number) {
  try {
    const [userRows, missionRows, txRows, budgetRows, goalRows, chatRows] = await Promise.all([
      db
        .select({ dismissedAlertIdsJson: users.dismissedAlertIdsJson })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1),
      db.select().from(missions).where(eq(missions.userId, userId)).orderBy(desc(missions.date)),
      db.select().from(transactions).where(eq(transactions.userId, userId)).orderBy(desc(transactions.date)),
      db.select().from(budgetPlans).where(eq(budgetPlans.userId, userId)).limit(1),
      db.select().from(savingsGoals).where(eq(savingsGoals.userId, userId)).orderBy(desc(savingsGoals.createdAt)),
      db.select().from(chatMessages).where(eq(chatMessages.userId, userId)).orderBy(asc(chatMessages.createdAt)),
    ]);

    const mappedMissions: Mission[] = missionRows.map((row) => ({
      id: row.clientId,
      title: row.title,
      description: row.description,
      date: row.date,
      time: row.time,
      durationMinutes: row.durationMinutes,
      category: row.category as Mission['category'],
      priority: row.priority as Mission['priority'],
      completed: row.completed,
      reminderEnabled: row.reminderEnabled,
      createdAt: row.createdAt.toISOString().slice(0, 10),
    }));

    const mappedTransactions: Transaction[] = txRows.map((row) => ({
      id: row.clientId,
      type: row.type as Transaction['type'],
      category: row.category as Transaction['category'],
      amount: fromNumeric(row.amount),
      date: row.date,
      note: row.note,
      paymentMethod: row.paymentMethod as Transaction['paymentMethod'],
      createdAt: row.createdAt.toISOString().slice(0, 10),
    }));

    let mappedBudget: BudgetPlan | null = null;
    if (budgetRows[0]) {
      mappedBudget = {
        monthlyIncomeTarget: fromNumeric(budgetRows[0].monthlyIncomeTarget),
        monthlySavingsGoal: fromNumeric(budgetRows[0].monthlySavingsGoal),
        categoryLimits: JSON.parse(budgetRows[0].categoryLimitsJson),
      };
    }

    const mappedGoals: SavingsGoal[] = goalRows.map((row) => ({
      id: row.clientId,
      name: row.name,
      targetAmount: fromNumeric(row.targetAmount),
      currentAmount: fromNumeric(row.currentAmount),
      targetDate: row.targetDate,
      color: row.color,
    }));

    const mappedChat = chatRows.map((row) => ({
      id: String(row.id),
      role: row.role as 'user' | 'assistant',
      content: row.content,
      modelUsed: row.modelUsed,
      persona: row.persona,
      createdAt: row.createdAt.toISOString(),
    }));

    return {
      missions: mappedMissions,
      transactions: mappedTransactions,
      budgetPlan: mappedBudget,
      savingsGoals: mappedGoals,
      dismissedAlertIds: parseDismissedIds(userRows[0]?.dismissedAlertIdsJson),
      chatMessages: mappedChat,
    };
  } catch (error) {
    console.error('Database load workspace failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function updateDismissedAlertIds(userId: number, ids: string[]) {
  try {
    const clean = Array.from(new Set(ids.filter((id) => typeof id === 'string' && id.trim().length > 0))).slice(0, 500);
    await db
      .update(users)
      .set({ dismissedAlertIdsJson: JSON.stringify(clean) })
      .where(eq(users.id, userId));
  } catch (error) {
    console.error('Database dismissed alerts update failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function upsertMission(userId: number, m: Mission) {
  try {
    await db
      .insert(missions)
      .values({
        userId,
        clientId: m.id,
        title: m.title,
        description: m.description,
        date: m.date,
        time: m.time,
        durationMinutes: m.durationMinutes,
        category: m.category,
        priority: m.priority,
        completed: m.completed,
        reminderEnabled: m.reminderEnabled,
      })
      .onConflictDoUpdate({
        target: [missions.userId, missions.clientId],
        set: {
          title: m.title,
          description: m.description,
          date: m.date,
          time: m.time,
          durationMinutes: m.durationMinutes,
          category: m.category,
          priority: m.priority,
          completed: m.completed,
          reminderEnabled: m.reminderEnabled,
        },
      });
  } catch (error) {
    console.error('Database mission upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function deleteMissionByClientId(userId: number, clientId: string) {
  try {
    await db
      .delete(missions)
      .where(and(eq(missions.userId, userId), eq(missions.clientId, clientId)));
  } catch (error) {
    console.error('Database mission delete failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function upsertTransaction(userId: number, tx: Transaction) {
  try {
    await db
      .insert(transactions)
      .values({
        userId,
        clientId: tx.id,
        type: tx.type,
        category: tx.category,
        amount: toNumericStr(tx.amount),
        date: tx.date,
        note: tx.note,
        paymentMethod: tx.paymentMethod,
      })
      .onConflictDoUpdate({
        target: [transactions.userId, transactions.clientId],
        set: {
          type: tx.type,
          category: tx.category,
          amount: toNumericStr(tx.amount),
          date: tx.date,
          note: tx.note,
          paymentMethod: tx.paymentMethod,
        },
      });
  } catch (error) {
    console.error('Database transaction upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function deleteTransactionByClientId(userId: number, clientId: string) {
  try {
    await db
      .delete(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.clientId, clientId)));
  } catch (error) {
    console.error('Database transaction delete failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function upsertBudgetPlan(userId: number, plan: BudgetPlan) {
  try {
    const json = JSON.stringify(plan.categoryLimits);
    await db
      .insert(budgetPlans)
      .values({
        userId,
        monthlyIncomeTarget: toNumericStr(plan.monthlyIncomeTarget),
        monthlySavingsGoal: toNumericStr(plan.monthlySavingsGoal),
        categoryLimitsJson: json,
      })
      .onConflictDoUpdate({
        target: budgetPlans.userId,
        set: {
          monthlyIncomeTarget: toNumericStr(plan.monthlyIncomeTarget),
          monthlySavingsGoal: toNumericStr(plan.monthlySavingsGoal),
          categoryLimitsJson: json,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    console.error('Database budget upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function upsertSavingsGoal(userId: number, goal: SavingsGoal) {
  try {
    await db
      .insert(savingsGoals)
      .values({
        userId,
        clientId: goal.id,
        name: goal.name,
        targetAmount: toNumericStr(goal.targetAmount),
        currentAmount: toNumericStr(goal.currentAmount),
        targetDate: goal.targetDate,
        color: goal.color,
      })
      .onConflictDoUpdate({
        target: [savingsGoals.userId, savingsGoals.clientId],
        set: {
          name: goal.name,
          targetAmount: toNumericStr(goal.targetAmount),
          currentAmount: toNumericStr(goal.currentAmount),
          targetDate: goal.targetDate,
          color: goal.color,
        },
      });
  } catch (error) {
    console.error('Database goal upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function deleteSavingsGoalByClientId(userId: number, clientId: string) {
  try {
    await db
      .delete(savingsGoals)
      .where(and(eq(savingsGoals.userId, userId), eq(savingsGoals.clientId, clientId)));
  } catch (error) {
    console.error('Database goal delete failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function appendChatMessage(
  userId: number,
  role: 'user' | 'assistant',
  content: string,
  modelUsed: string,
  persona: string,
) {
  try {
    const [inserted] = await db
      .insert(chatMessages)
      .values({ userId, role, content, modelUsed, persona })
      .returning();
    return inserted;
  } catch (error) {
    console.error('Database chat insert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function clearChatMessagesForUser(userId: number) {
  try {
    await db.delete(chatMessages).where(eq(chatMessages.userId, userId));
  } catch (error) {
    console.error('Database chat clear failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

interface WorkspaceSyncPayload {
  missions: Mission[];
  transactions: Transaction[];
  budgetPlan: BudgetPlan;
  savingsGoals: SavingsGoal[];
  dismissedAlertIds?: string[];
}

async function batchUpsertInTransaction(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  userId: number,
  payload: WorkspaceSyncPayload,
) {
  for (const batch of chunkArray(payload.missions, 100)) {
    if (batch.length === 0) continue;
    await tx
      .insert(missions)
      .values(
        batch.map((m) => ({
          userId,
          clientId: m.id,
          title: m.title,
          description: m.description,
          date: m.date,
          time: m.time,
          durationMinutes: m.durationMinutes,
          category: m.category,
          priority: m.priority,
          completed: m.completed,
          reminderEnabled: m.reminderEnabled,
        })),
      )
      .onConflictDoUpdate({
        target: [missions.userId, missions.clientId],
        set: {
          title: sql`excluded.title`,
          description: sql`excluded.description`,
          date: sql`excluded.date`,
          time: sql`excluded.time`,
          durationMinutes: sql`excluded.duration_minutes`,
          category: sql`excluded.category`,
          priority: sql`excluded.priority`,
          completed: sql`excluded.completed`,
          reminderEnabled: sql`excluded.reminder_enabled`,
        },
      });
  }

  for (const batch of chunkArray(payload.transactions, 100)) {
    if (batch.length === 0) continue;
    await tx
      .insert(transactions)
      .values(
        batch.map((t) => ({
          userId,
          clientId: t.id,
          type: t.type,
          category: t.category,
          amount: toNumericStr(t.amount),
          date: t.date,
          note: t.note,
          paymentMethod: t.paymentMethod,
        })),
      )
      .onConflictDoUpdate({
        target: [transactions.userId, transactions.clientId],
        set: {
          type: sql`excluded.type`,
          category: sql`excluded.category`,
          amount: sql`excluded.amount`,
          date: sql`excluded.date`,
          note: sql`excluded.note`,
          paymentMethod: sql`excluded.payment_method`,
        },
      });
  }

  const budgetJson = JSON.stringify(payload.budgetPlan.categoryLimits);
  await tx
    .insert(budgetPlans)
    .values({
      userId,
      monthlyIncomeTarget: toNumericStr(payload.budgetPlan.monthlyIncomeTarget),
      monthlySavingsGoal: toNumericStr(payload.budgetPlan.monthlySavingsGoal),
      categoryLimitsJson: budgetJson,
    })
    .onConflictDoUpdate({
      target: budgetPlans.userId,
      set: {
        monthlyIncomeTarget: toNumericStr(payload.budgetPlan.monthlyIncomeTarget),
        monthlySavingsGoal: toNumericStr(payload.budgetPlan.monthlySavingsGoal),
        categoryLimitsJson: budgetJson,
        updatedAt: new Date(),
      },
    });

  for (const batch of chunkArray(payload.savingsGoals, 100)) {
    if (batch.length === 0) continue;
    await tx
      .insert(savingsGoals)
      .values(
        batch.map((g) => ({
          userId,
          clientId: g.id,
          name: g.name,
          targetAmount: toNumericStr(g.targetAmount),
          currentAmount: toNumericStr(g.currentAmount),
          targetDate: g.targetDate,
          color: g.color,
        })),
      )
      .onConflictDoUpdate({
        target: [savingsGoals.userId, savingsGoals.clientId],
        set: {
          name: sql`excluded.name`,
          targetAmount: sql`excluded.target_amount`,
          currentAmount: sql`excluded.current_amount`,
          targetDate: sql`excluded.target_date`,
          color: sql`excluded.color`,
        },
      });
  }

  if (Array.isArray(payload.dismissedAlertIds)) {
    const clean = Array.from(
      new Set(payload.dismissedAlertIds.filter((id) => typeof id === 'string' && id.trim().length > 0)),
    ).slice(0, 500);
    await tx
      .update(users)
      .set({ dismissedAlertIdsJson: JSON.stringify(clean) })
      .where(eq(users.id, userId));
  }
}

export async function syncFullWorkspace(userId: number, payload: WorkspaceSyncPayload) {
  try {
    await db.transaction(async (tx) => {
      await batchUpsertInTransaction(tx, userId, payload);
    });
  } catch (error) {
    console.error('Database full workspace sync failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function resetWorkspaceForUser(userId: number, payload: WorkspaceSyncPayload) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(missions).where(eq(missions.userId, userId));
      await tx.delete(transactions).where(eq(transactions.userId, userId));
      await tx.delete(savingsGoals).where(eq(savingsGoals.userId, userId));
      await tx.delete(chatMessages).where(eq(chatMessages.userId, userId));
      await tx.delete(embeddingCache).where(eq(embeddingCache.ownerKey, `user:${userId}`));
      await tx
        .update(users)
        .set({ dismissedAlertIdsJson: '[]' })
        .where(eq(users.id, userId));

      await batchUpsertInTransaction(tx, userId, {
        ...payload,
        dismissedAlertIds: [],
      });
    });
  } catch (error) {
    console.error('Database reset workspace failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getCachedEmbeddings(
  ownerKey: string,
  hashes: string[],
  model = 'gemini-embedding-2',
): Promise<Map<string, number[]>> {
  const result = new Map<string, number[]>();
  if (hashes.length === 0) return result;
  try {
    for (const batch of chunkArray(Array.from(new Set(hashes)), 200)) {
      const rows = await db
        .select({
          contentHash: embeddingCache.contentHash,
          vectorJson: embeddingCache.vectorJson,
        })
        .from(embeddingCache)
        .where(
          and(
            eq(embeddingCache.ownerKey, ownerKey),
            eq(embeddingCache.model, model),
            inArray(embeddingCache.contentHash, batch),
          ),
        );
      for (const row of rows) {
        try {
          const vec = JSON.parse(row.vectorJson);
          if (Array.isArray(vec) && vec.length > 0) {
            result.set(row.contentHash, vec as number[]);
          }
        } catch {
          // Ignore malformed cache row
        }
      }
    }
    return result;
  } catch (error) {
    console.error('Database embedding cache lookup failed:', error);
    return result;
  }
}

export async function upsertCachedEmbeddings(
  ownerKey: string,
  entries: Array<{ contentHash: string; vector: number[] }>,
  model = 'gemini-embedding-2',
): Promise<void> {
  if (entries.length === 0) return;
  try {
    for (const batch of chunkArray(entries, 100)) {
      await db
        .insert(embeddingCache)
        .values(
          batch.map((e) => ({
            ownerKey,
            contentHash: e.contentHash,
            model,
            vectorJson: JSON.stringify(e.vector),
            updatedAt: new Date(),
          })),
        )
        .onConflictDoUpdate({
          target: [embeddingCache.ownerKey, embeddingCache.contentHash],
          set: {
            model: sql`excluded.model`,
            vectorJson: sql`excluded.vector_json`,
            updatedAt: new Date(),
          },
        });
    }
  } catch (error) {
    console.error('Database embedding cache write failed:', error);
  }
}
