import {
  boolean,
  doublePrecision,
  integer,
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
    amount: doublePrecision('amount').notNull(),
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
  monthlyIncomeTarget: doublePrecision('monthly_income_target').notNull(),
  monthlySavingsGoal: doublePrecision('monthly_savings_goal').notNull(),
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
    targetAmount: doublePrecision('target_amount').notNull(),
    currentAmount: doublePrecision('current_amount').notNull(),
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
