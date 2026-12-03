import React, { useState } from 'react';
import { ArrowRight, Check, Loader2, Sparkles, Trash2, X } from 'lucide-react';
import { parseNaturalLanguageExpense } from '../lib/aiClient';
import { getTodayIso } from '../lib/format';
import type { Expense, ParsedExpenseDraft, PaymentMethod } from '../types/expense';

interface QuickEntryBarProps {
  categories: string[];
  currencyCode: string;
  currencySymbol: string;
  onCommitExpenses: (items: Omit<Expense, 'id' | 'createdAt'>[]) => void;
}

const EXAMPLE_PROMPTS = [
  '$18.50 lunch at Sweetgreen and $6.25 oat latte today',
  'Paid $64.80 at Trader Joe’s for groceries yesterday',
  'Uber ride to airport $42.00 on Card',
];

const PAYMENT_METHODS: PaymentMethod[] = ['Card', 'Digital Wallet', 'Bank Transfer', 'Cash'];

export const QuickEntryBar: React.FC<QuickEntryBarProps> = ({
  categories,
  currencyCode,
  currencySymbol,
  onCommitExpenses,
}) => {
  const [input, setInput] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<ParsedExpenseDraft[]>([]);

  const handleParse = async (textToParse?: string) => {
    const query = (textToParse ?? input).trim();
    if (!query || isParsing) return;

    setError(null);
    setDrafts([]);
    setIsParsing(true);
    try {
      const parsed = await parseNaturalLanguageExpense({
        text: query,
        today: getTodayIso(),
        currency: currencyCode,
        categories,
      });
      if (parsed.length === 0) {
        setError(
          "Could not extract an expense from that note. Try something like 'Lunch at Sweetgreen 18.50' or 'Coffee 6'.",
        );
      } else {
        setDrafts(parsed);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse expense right now.');
    } finally {
      setIsParsing(false);
    }
  };

  const updateDraft = (id: string, patch: Partial<ParsedExpenseDraft>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const handleSaveAll = () => {
    if (drafts.length === 0) return;
    if (drafts.some((d) => !(Number(d.amount) > 0))) {
      setError('Enter an amount greater than 0 for each draft before saving.');
      return;
    }
    onCommitExpenses(
      drafts.map((d) => ({
        merchant: d.merchant.trim() || 'Merchant',
        amount: Number(d.amount),
        currency: currencyCode,
        date: d.date || getTodayIso(),
        category: d.category,
        paymentMethod: d.paymentMethod,
        notes: d.notes.trim(),
        source: 'natural_language',
      })),
    );
    setDrafts([]);
    setInput('');
    setError(null);
  };

  return (
    <section className="bg-white border border-[#E6E4DD] rounded-xl p-5">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#525866]">
            <Sparkles className="w-3.5 h-3.5 text-[#0F766E]" />
            <span>Quick Natural-Language Entry</span>
          </div>
          <span className="hidden sm:inline text-xs text-[#7C828D]">
            Supports multiple items and relative dates
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleParse();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. Spent $24.50 at Sweetgreen for lunch and $5.80 coffee yesterday"
            aria-label="Natural language expense entry"
            className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] placeholder:text-[#7C828D] focus:outline-none focus:border-[#0F766E] focus:bg-white transition-colors"
          />
          <button
            type="submit"
            disabled={isParsing || !input.trim()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isParsing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Parsing</span>
              </>
            ) : (
              <>
                <span>Parse Expense</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Tryable example prompts */}
        {drafts.length === 0 && !isParsing && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="text-xs text-[#7C828D]">Try:</span>
            {EXAMPLE_PROMPTS.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setInput(example);
                  handleParse(example);
                }}
                className="text-xs text-[#525866] hover:text-[#0F766E] bg-[#F3F2EE] hover:bg-[#E6E4DD]/70 px-2.5 py-1 rounded-md transition-colors text-left cursor-pointer"
              >
                {example}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="text-[#B91C1C] hover:text-[#991B1B] shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isParsing && (
          <div className="border-t border-[#E6E4DD] pt-3 mt-1 space-y-2">
            <div className="h-10 bg-[#F3F2EE] rounded-lg animate-pulse" />
          </div>
        )}

        {/* Parsed review rows */}
        {drafts.length > 0 && !isParsing && (
          <div className="border-t border-[#E6E4DD] pt-4 mt-1 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs font-medium text-[#111827]">
                Review {drafts.length} parsed {drafts.length === 1 ? 'expense' : 'expenses'} before saving
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrafts([])}
                  className="px-3 py-1.5 text-xs font-medium text-[#525866] hover:text-[#111827] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveAll}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D655E] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save to Ledger</span>
                </button>
              </div>
            </div>

            <div className="divide-y divide-[#E6E4DD] border border-[#E6E4DD] rounded-lg overflow-hidden">
              {drafts.map((draft) => (
                <div
                  key={draft.id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2.5 p-3 bg-[#FAF9F6] items-center"
                >
                  <div className="md:col-span-3">
                    <label className="block text-[11px] text-[#7C828D] mb-0.5">Merchant</label>
                    <input
                      type="text"
                      value={draft.merchant}
                      onChange={(e) => updateDraft(draft.id, { merchant: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E6E4DD] rounded-md text-[#111827] focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] text-[#7C828D] mb-0.5">
                      Amount ({currencySymbol})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={draft.amount || ''}
                      placeholder="0.00"
                      onChange={(e) =>
                        updateDraft(draft.id, { amount: parseFloat(e.target.value) || 0 })
                      }
                      className={`w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border rounded-md text-[#111827] focus:outline-none focus:border-[#0F766E] ${
                        draft.amount <= 0 ? 'border-[#D97706]' : 'border-[#E6E4DD]'
                      }`}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] text-[#7C828D] mb-0.5">Date</label>
                    <input
                      type="date"
                      value={draft.date}
                      onChange={(e) => updateDraft(draft.id, { date: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-[#E6E4DD] rounded-md text-[#111827] focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] text-[#7C828D] mb-0.5">Category</label>
                    <select
                      value={draft.category}
                      onChange={(e) => updateDraft(draft.id, { category: e.target.value })}
                      className="w-full px-2 py-1.5 text-xs bg-white border border-[#E6E4DD] rounded-md text-[#111827] focus:outline-none focus:border-[#0F766E]"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] text-[#7C828D] mb-0.5">Method</label>
                    <select
                      value={draft.paymentMethod}
                      onChange={(e) =>
                        updateDraft(draft.id, { paymentMethod: e.target.value as PaymentMethod })
                      }
                      className="w-full px-2 py-1.5 text-xs bg-white border border-[#E6E4DD] rounded-md text-[#111827] focus:outline-none focus:border-[#0F766E]"
                    >
                      {PAYMENT_METHODS.map((pm) => (
                        <option key={pm} value={pm}>
                          {pm}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-1 flex justify-end pt-3 md:pt-4">
                    <button
                      type="button"
                      onClick={() => removeDraft(draft.id)}
                      aria-label="Remove parsed expense"
                      className="p-1.5 text-[#7C828D] hover:text-[#DC2626] rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
