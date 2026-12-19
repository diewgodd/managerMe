import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type {
  ExpenseCategory,
  IncomeCategory,
  PaymentMethod,
  Transaction,
  TransactionCategory,
  TransactionType,
} from '../types/app';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
} from '../utils/constants';
import { toISODate } from '../utils/lifeStats';

interface TransactionModalProps {
  open: boolean;
  editingTransaction: Transaction | null;
  defaultDate?: string;
  defaultType?: TransactionType;
  onClose: () => void;
  onSave: (data: Omit<Transaction, 'id' | 'createdAt'>, editingId?: string) => void;
}

export function TransactionModal({
  open,
  editingTransaction,
  defaultDate,
  defaultType = 'expense',
  onClose,
  onSave,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [category, setCategory] = useState<TransactionCategory>('food');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(defaultDate || toISODate(new Date()));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('wallet');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingTransaction) {
      setType(editingTransaction.type);
      setCategory(editingTransaction.category);
      setAmount(String(editingTransaction.amount));
      setDate(editingTransaction.date);
      setPaymentMethod(editingTransaction.paymentMethod);
      setNote(editingTransaction.note);
    } else {
      setType(defaultType);
      setCategory(defaultType === 'income' ? 'salary' : 'food');
      setAmount('');
      setDate(defaultDate || toISODate(new Date()));
      setPaymentMethod('wallet');
      setNote('');
    }
    setError('');
  }, [open, editingTransaction, defaultDate, defaultType]);

  if (!open) return null;

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    setCategory(nextType === 'income' ? 'salary' : 'food');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('กรุณาระบุจำนวนเงินที่มากกว่า 0 บาท');
      return;
    }
    if (!date) {
      setError('กรุณาเลือกวันที่ทำรายการ');
      return;
    }
    onSave(
      {
        type,
        category,
        amount: Math.round(numericAmount * 100) / 100,
        date,
        paymentMethod,
        note: note.trim(),
      },
      editingTransaction?.id,
    );
    onClose();
  };

  const categoryEntries =
    type === 'income'
      ? (Object.keys(INCOME_CATEGORIES) as IncomeCategory[]).map((k) => ({
          key: k,
          label: INCOME_CATEGORIES[k].label,
        }))
      : (Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[]).map((k) => ({
          key: k,
          label: EXPENSE_CATEGORIES[k].label,
        }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingTransaction ? 'แก้ไขรายการการเงิน' : 'บันทึกรายรับ-รายจ่าย'}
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
            {editingTransaction ? 'แก้ไขรายการการเงิน' : 'บันทึกรายรับ-รายจ่าย'}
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

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => handleTypeSwitch('income')}
            className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
              type === 'income'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            รายรับ (+)
          </button>
          <button
            type="button"
            onClick={() => handleTypeSwitch('expense')}
            className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
              type === 'expense'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            รายจ่าย (-)
          </button>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-amount" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                จำนวนเงิน (บาท) *
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="tx-date" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                วันที่ *
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-category" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                หมวดหมู่
              </label>
              <select
                id="tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {categoryEntries.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tx-method" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                ช่องทางชำระ
              </label>
              <select
                id="tx-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {(Object.keys(PAYMENT_METHODS) as PaymentMethod[]).map((k) => (
                  <option key={k} value={k}>
                    {PAYMENT_METHODS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="tx-note" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              บันทึกช่วยจำ
            </label>
            <input
              id="tx-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ค่ากาแฟเช้า, งานฟรีแลนซ์ลูกค้า"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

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
            className={`rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-colors ${
              type === 'income'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            {editingTransaction ? 'บันทึกการแก้ไข' : 'บันทึกรายการ'}
          </button>
        </div>
      </form>
    </div>
  );
}
