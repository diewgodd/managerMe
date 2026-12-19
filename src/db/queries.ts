import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  budgetPlans,
  chatMessages,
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
    const [missionRows, txRows, budgetRows, goalRows, chatRows] = await Promise.all([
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
      amount: row.amount,
      date: row.date,
      note: row.note,
      paymentMethod: row.paymentMethod as Transaction['paymentMethod'],
      createdAt: row.createdAt.toISOString().slice(0, 10),
    }));

    let mappedBudget: BudgetPlan | null = null;
    if (budgetRows[0]) {
      mappedBudget = {
        monthlyIncomeTarget: budgetRows[0].monthlyIncomeTarget,
        monthlySavingsGoal: budgetRows[0].monthlySavingsGoal,
        categoryLimits: JSON.parse(budgetRows[0].categoryLimitsJson),
      };
    }

    const mappedGoals: SavingsGoal[] = goalRows.map((row) => ({
      id: row.clientId,
      name: row.name,
      targetAmount: row.targetAmount,
      currentAmount: row.currentAmount,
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
      chatMessages: mappedChat,
    };
  } catch (error) {
    console.error('Database load workspace failed:', error);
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
        amount: tx.amount,
        date: tx.date,
        note: tx.note,
        paymentMethod: tx.paymentMethod,
      })
      .onConflictDoUpdate({
        target: [transactions.userId, transactions.clientId],
        set: {
          type: tx.type,
          category: tx.category,
          amount: tx.amount,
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
        monthlyIncomeTarget: plan.monthlyIncomeTarget,
        monthlySavingsGoal: plan.monthlySavingsGoal,
        categoryLimitsJson: json,
      })
      .onConflictDoUpdate({
        target: budgetPlans.userId,
        set: {
          monthlyIncomeTarget: plan.monthlyIncomeTarget,
          monthlySavingsGoal: plan.monthlySavingsGoal,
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
        targetAmount: goal.targetAmount,
        currentAmount: goal.currentAmount,
        targetDate: goal.targetDate,
        color: goal.color,
      })
      .onConflictDoUpdate({
        target: [savingsGoals.userId, savingsGoals.clientId],
        set: {
          name: goal.name,
          targetAmount: goal.targetAmount,
          currentAmount: goal.currentAmount,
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

export async function syncFullWorkspace(
  userId: number,
  payload: {
    missions: Mission[];
    transactions: Transaction[];
    budgetPlan: BudgetPlan;
    savingsGoals: SavingsGoal[];
  },
) {
  try {
    for (const m of payload.missions) {
      await upsertMission(userId, m);
    }
    for (const tx of payload.transactions) {
      await upsertTransaction(userId, tx);
    }
    await upsertBudgetPlan(userId, payload.budgetPlan);
    for (const g of payload.savingsGoals) {
      await upsertSavingsGoal(userId, g);
    }
  } catch (error) {
    console.error('Database full workspace sync failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
