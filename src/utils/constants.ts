import type {
  ExpenseCategory,
  IncomeCategory,
  MissionCategory,
  MissionPriority,
  PaymentMethod,
  TransactionCategory,
} from '../types/app';

export const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

export const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export const THAI_WEEKDAYS_SHORT = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

export const THAI_WEEKDAYS_FULL = [
  'วันอาทิตย์',
  'วันจันทร์',
  'วันอังคาร',
  'วันพุธ',
  'วันพฤหัสบดี',
  'วันศุกร์',
  'วันเสาร์',
];

export const MISSION_CATEGORIES: Record<
  MissionCategory,
  { label: string; color: string; bgLight: string; bgDark: string; textClass: string }
> = {
  work: {
    label: 'งาน',
    color: '#4F46E5',
    bgLight: 'bg-indigo-50',
    bgDark: 'dark:bg-indigo-500/15',
    textClass: 'text-indigo-700 dark:text-indigo-300',
  },
  health: {
    label: 'สุขภาพ',
    color: '#059669',
    bgLight: 'bg-emerald-50',
    bgDark: 'dark:bg-emerald-500/15',
    textClass: 'text-emerald-700 dark:text-emerald-300',
  },
  family: {
    label: 'ครอบครัว',
    color: '#E11D48',
    bgLight: 'bg-rose-50',
    bgDark: 'dark:bg-rose-500/15',
    textClass: 'text-rose-700 dark:text-rose-300',
  },
  finance: {
    label: 'การเงิน',
    color: '#D97706',
    bgLight: 'bg-amber-50',
    bgDark: 'dark:bg-amber-500/15',
    textClass: 'text-amber-700 dark:text-amber-300',
  },
  growth: {
    label: 'พัฒนาตัวเอง',
    color: '#0284C7',
    bgLight: 'bg-sky-50',
    bgDark: 'dark:bg-sky-500/15',
    textClass: 'text-sky-700 dark:text-sky-300',
  },
};

export const MISSION_PRIORITIES: Record<
  MissionPriority,
  { label: string; textClass: string; dotColor: string; rank: number }
> = {
  urgent: {
    label: 'ด่วนมาก',
    textClass: 'text-rose-600 dark:text-rose-400',
    dotColor: '#E11D48',
    rank: 0,
  },
  high: {
    label: 'สำคัญ',
    textClass: 'text-amber-600 dark:text-amber-400',
    dotColor: '#D97706',
    rank: 1,
  },
  normal: {
    label: 'ทั่วไป',
    textClass: 'text-sky-600 dark:text-sky-400',
    dotColor: '#0284C7',
    rank: 2,
  },
};

export const INCOME_CATEGORIES: Record<IncomeCategory, { label: string; color: string }> = {
  salary: { label: 'เงินเดือน', color: '#059669' },
  freelance: { label: 'ฟรีแลนซ์', color: '#0D9488' },
  investment: { label: 'การลงทุน / ปันผล', color: '#0284C7' },
  other_income: { label: 'รายรับอื่นๆ', color: '#7C3AED' },
};

export const EXPENSE_CATEGORIES: Record<ExpenseCategory, { label: string; color: string }> = {
  food: { label: 'อาหารและเครื่องดื่ม', color: '#F97316' },
  transport: { label: 'เดินทาง', color: '#0284C7' },
  housing: { label: 'ที่อยู่อาศัยและบิล', color: '#4F46E5' },
  shopping: { label: 'ช้อปปิ้ง', color: '#E11D48' },
  health_exp: { label: 'สุขภาพ', color: '#059669' },
  entertainment: { label: 'บันเทิง / พักผ่อน', color: '#7C3AED' },
  saving_transfer: { label: 'โอนเก็บออม / ลงทุน', color: '#0D9488' },
  other_expense: { label: 'รายจ่ายอื่นๆ', color: '#64748B' },
};

export const ALL_TRANSACTION_CATEGORIES: Record<
  TransactionCategory,
  { label: string; color: string; type: 'income' | 'expense' }
> = {
  salary: { ...INCOME_CATEGORIES.salary, type: 'income' },
  freelance: { ...INCOME_CATEGORIES.freelance, type: 'income' },
  investment: { ...INCOME_CATEGORIES.investment, type: 'income' },
  other_income: { ...INCOME_CATEGORIES.other_income, type: 'income' },
  food: { ...EXPENSE_CATEGORIES.food, type: 'expense' },
  transport: { ...EXPENSE_CATEGORIES.transport, type: 'expense' },
  housing: { ...EXPENSE_CATEGORIES.housing, type: 'expense' },
  shopping: { ...EXPENSE_CATEGORIES.shopping, type: 'expense' },
  health_exp: { ...EXPENSE_CATEGORIES.health_exp, type: 'expense' },
  entertainment: { ...EXPENSE_CATEGORIES.entertainment, type: 'expense' },
  saving_transfer: { ...EXPENSE_CATEGORIES.saving_transfer, type: 'expense' },
  other_expense: { ...EXPENSE_CATEGORIES.other_expense, type: 'expense' },
};

export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  transfer: 'โอนผ่านธนาคาร',
  credit: 'บัตรเครดิต',
  wallet: 'วอลเล็ต / QR',
  cash: 'เงินสด',
};
