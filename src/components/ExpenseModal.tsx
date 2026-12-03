import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { formatMoney, getTodayIso } from '../lib/format';
import type { Expense, PaymentMethod } from '../types/expense';

interface ExpenseModalProps {
  isOpen: boolean;
  editingExpense: Expense | null;
  categories: string[];
  currencyCode: string;
  currencySymbol: string;
  onClose: () => void;
  onSave: (
    data: Omit<Expense, 'id' | 'createdAt'>,
    existingId?: string,
  ) => void;
  onDelete: (id: string) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['Card', 'Digital Wallet', 'Bank Transfer', 'Cash'];

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  isOpen,
  editingExpense,
  categories,
  currencyCode,
  currencySymbol,
  onClose,
  onSave,
  onDelete,
}) => {
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [category, setCategory] = useState(categories[0] || 'Other');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [notes, setNotes] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setConfirmDelete(false);
    if (editingExpense) {
      setMerchant(editingExpense.merchant);
      setAmount(editingExpense.amount.toFixed(2));
      setDate(editingExpense.date);
      setCategory(editingExpense.category);
      setPaymentMethod(editingExpense.paymentMethod);
      setNotes(editingExpense.notes);
    } else {
      setMerchant('');
      setAmount('');
      setDate(getTodayIso());
      setCategory(categories[0] || 'Other');
      setPaymentMethod('Card');
      setNotes('');
    }
  }, [isOpen, editingExpense, categories]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (!merchant.trim() || Number.isNaN(numericAmount) || numericAmount <= 0) return;

    onSave(
      {
        merchant: merchant.trim(),
        amount: numericAmount,
        currency: editingExpense?.currency || currencyCode,
        date: date || getTodayIso(),
        category,
        paymentMethod,
        notes: notes.trim(),
        source: editingExpense?.source || 'manual',
        lineItems: editingExpense?.lineItems,
        receiptImageUrl: editingExpense?.receiptImageUrl,
      },
      editingExpense?.id,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#111827]/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={editingExpense ? 'Edit expense' : 'Add manual expense'}
    >
      <div className="w-full max-w-md bg-white h-full border-l border-[#E6E4DD] flex flex-col justify-between overflow-y-auto">
        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#E6E4DD] pb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#111827]">
                {editingExpense ? 'Edit Expense' : 'Log Expense'}
              </h2>
              {editingExpense && (
                <p className="text-xs text-[#7C828D] mt-0.5">
                  Source: {editingExpense.source.replace('_', ' ')}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="p-1.5 text-[#525866] hover:text-[#111827] rounded-md transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form id="expense-drawer-form" onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#525866] mb-1.5">
                Merchant or Payee
              </label>
              <input
                type="text"
                required
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                placeholder="e.g. Trader Joe's"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1.5">
                  Amount ({currencySymbol})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1.5">Date</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1.5">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1.5">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#525866] mb-1.5">Notes</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional memo or purchase context"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white resize-none"
              />
            </div>

            {editingExpense?.lineItems && editingExpense.lineItems.length > 0 && (
              <div className="pt-2 border-t border-[#E6E4DD]">
                <p className="text-xs font-medium text-[#525866] mb-2">
                  Extracted Receipt Line Items
                </p>
                <div className="bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg divide-y divide-[#E6E4DD]">
                  {editingExpense.lineItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-3 py-2 text-xs"
                    >
                      <span className="text-[#111827]">{item.name}</span>
                      <span className="font-mono tabular-nums text-[#525866]">
                        {formatMoney(item.amount, currencySymbol)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>
        </div>

        <div className="p-6 border-t border-[#E6E4DD] bg-[#FAF9F6] flex items-center justify-between gap-3">
          {editingExpense ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDelete(editingExpense.id);
                    onClose();
                  }}
                  className="px-3 py-2 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-2 text-xs text-[#525866] hover:text-[#111827] cursor-pointer"
                >
                  Keep
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#525866] hover:text-[#111827] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="expense-drawer-form"
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D655E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {editingExpense ? 'Save Changes' : 'Add Expense'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
