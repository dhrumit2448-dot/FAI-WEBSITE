import React, { useState } from 'react';
import { Download, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { exportExpensesToCsv } from '../lib/format';
import type { Expense, WorkspacePreferences } from '../types/expense';

interface SettingsViewProps {
  preferences: WorkspacePreferences;
  categories: string[];
  expenses: Expense[];
  onUpdatePreferences: (next: WorkspacePreferences) => void;
  onAddCategory: (category: string) => void;
  onRemoveCategory: (category: string) => void;
  onResetDemo: () => void;
  onClearAll: () => void;
}

const CURRENCY_OPTIONS = [
  { code: 'USD', symbol: '$', label: 'USD ($) — US Dollar' },
  { code: 'EUR', symbol: '€', label: 'EUR (€) — Euro' },
  { code: 'GBP', symbol: '£', label: 'GBP (£) — British Pound' },
  { code: 'CAD', symbol: 'CA$', label: 'CAD (CA$) — Canadian Dollar' },
  { code: 'INR', symbol: '₹', label: 'INR (₹) — Indian Rupee' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  preferences,
  categories,
  expenses,
  onUpdatePreferences,
  onAddCategory,
  onRemoveCategory,
  onResetDemo,
  onClearAll,
}) => {
  const [newCategory, setNewCategory] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newCategory.trim();
    if (!cleaned) return;
    if (!categories.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      onAddCategory(cleaned);
    }
    setNewCategory('');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Profile & Currency */}
      <section className="bg-white border border-[#E6E4DD] rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#111827]">Ledger Preferences</h2>
          <p className="text-xs text-[#525866] mt-0.5">
            Stored locally in your browser with instant persistence
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-xs font-medium text-[#525866] mb-1.5">
              Account Display Name
            </label>
            <input
              type="text"
              value={preferences.userName}
              onChange={(e) =>
                onUpdatePreferences({ ...preferences, userName: e.target.value })
              }
              className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#525866] mb-1.5">
              Display Currency
            </label>
            <select
              value={preferences.currencyCode}
              onChange={(e) => {
                const opt = CURRENCY_OPTIONS.find((c) => c.code === e.target.value);
                if (opt) {
                  onUpdatePreferences({
                    ...preferences,
                    currencyCode: opt.code,
                    currencySymbol: opt.symbol,
                  });
                }
              }}
              className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
            >
              {CURRENCY_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="bg-white border border-[#E6E4DD] rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#111827]">Spending Categories</h2>
          <p className="text-xs text-[#525866] mt-0.5">
            AI natural-language parsing and receipt scanning automatically map expenses to these categories
          </p>
        </div>

        <form onSubmit={handleAddCategory} className="flex gap-2.5 max-w-md">
          <input
            type="text"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="Add custom category (e.g. Pets, Education)"
            className="flex-1 px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
          />
          <button
            type="submit"
            disabled={!newCategory.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </form>

        <div className="divide-y divide-[#E6E4DD] border border-[#E6E4DD] rounded-lg">
          {categories.map((cat) => (
            <div
              key={cat}
              className="flex items-center justify-between px-4 py-2.5 text-xs"
            >
              <span className="font-medium text-[#111827]">{cat}</span>
              {cat !== 'Other' && (
                <button
                  type="button"
                  onClick={() => onRemoveCategory(cat)}
                  aria-label={`Remove ${cat}`}
                  className="text-[#7C828D] hover:text-[#DC2626] p-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Data Controls */}
      <section className="bg-white border border-[#E6E4DD] rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#111827]">
            Local Storage & Data Controls
          </h2>
          <p className="text-xs text-[#525866] mt-0.5">
            Currently storing {expenses.length} transactions locally in your browser
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => exportExpensesToCsv(expenses, preferences.currencySymbol)}
            disabled={expenses.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#111827] bg-[#FAF9F6] hover:bg-[#F3F2EE] border border-[#E6E4DD] rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Ledger CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setConfirmClear(false);
              onResetDemo();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#111827] bg-[#FAF9F6] hover:bg-[#F3F2EE] border border-[#E6E4DD] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Demo Data</span>
          </button>

          {confirmClear ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="px-3.5 py-2 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Confirm Blank Slate
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2.5 py-2 text-xs text-[#525866] hover:text-[#111827] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] border border-[#FECACA] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All Expenses</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
