import {
  boolean,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').default('').notNull(),
  dismissedAlertIdsJson: text('dismissed_alert_ids_json').default('[]').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const missions = pgTable(
  'missions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    clientId: text('client_id').notNull(),
    title: text('title').notNull(),
    description: text('description').default('').notNull(),
    date: text('date').notNull(),
    time: text('time').notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    category: text('category').notNull(),
    priority: text('priority').notNull(),
    completed: boolean('completed').default(false).notNull(),
    reminderEnabled: boolean('reminder_enabled').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('missions_user_client_idx').on(table.userId, table.clientId)],
);

export const transactions = pgTable(
  'transactions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    clientId: text('client_id').notNull(),
    type: text('type').notNull(),
    category: text('category').notNull(),
    amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
    date: text('date').notNull(),
    note: text('note').default('').notNull(),
    paymentMethod: text('payment_method').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('transactions_user_client_idx').on(table.userId, table.clientId)],
);

export const budgetPlans = pgTable('budget_plans', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  monthlyIncomeTarget: numeric('monthly_income_target', { precision: 14, scale: 2 }).notNull(),
  monthlySavingsGoal: numeric('monthly_savings_goal', { precision: 14, scale: 2 }).notNull(),
  categoryLimitsJson: text('category_limits_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const savingsGoals = pgTable(
  'savings_goals',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    clientId: text('client_id').notNull(),
    name: text('name').notNull(),
    targetAmount: numeric('target_amount', { precision: 14, scale: 2 }).notNull(),
    currentAmount: numeric('current_amount', { precision: 14, scale: 2 }).notNull(),
    targetDate: text('target_date').notNull(),
    color: text('color').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('savings_goals_user_client_idx').on(table.userId, table.clientId)],
);

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(),
  content: text('content').notNull(),
  modelUsed: text('model_used').default('gemini-helium').notNull(),
  persona: text('persona').default('life_coach').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const embeddingCache = pgTable(
  'embedding_cache',
  {
    id: serial('id').primaryKey(),
    ownerKey: text('owner_key').notNull(),
    contentHash: text('content_hash').notNull(),
    model: text('model').default('gemini-embedding-2').notNull(),
    vectorJson: text('vector_json').notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('embedding_cache_owner_hash_idx').on(table.ownerKey, table.contentHash)],
);
