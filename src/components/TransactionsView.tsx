import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Plus, Search, X } from 'lucide-react';
import {
  exportExpensesToCsv,
  formatDateFull,
  formatMoney,
  formatMonthLabel,
} from '../lib/format';
import type { Expense } from '../types/expense';
import { QuickEntryBar } from './QuickEntryBar';

interface TransactionsViewProps {
  expenses: Expense[];
  categories: string[];
  selectedMonthKey: string;
  initialCategoryFilter: string;
  currencyCode: string;
  currencySymbol: string;
  onClearExternalCategory: () => void;
  onCommitExpenses: (items: Omit<Expense, 'id' | 'createdAt'>[]) => void;
  onEditExpense: (expense: Expense) => void;
  onOpenNewManual: () => void;
}

type SortKey = 'date-desc' | 'amount-desc' | 'amount-asc' | 'merchant-asc';

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  expenses,
  categories,
  selectedMonthKey,
  initialCategoryFilter,
  currencyCode,
  currencySymbol,
  onClearExternalCategory,
  onCommitExpenses,
  onEditExpense,
  onOpenNewManual,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(initialCategoryFilter || 'All');
  const [monthScope, setMonthScope] = useState<'selected' | 'all'>('selected');
  const [sortBy, setSortBy] = useState<SortKey>('date-desc');

  React.useEffect(() => {
    if (initialCategoryFilter) {
      setCategoryFilter(initialCategoryFilter);
    }
  }, [initialCategoryFilter]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = expenses.filter((e) => {
      if (monthScope === 'selected' && !e.date.startsWith(selectedMonthKey)) {
        return false;
      }
      if (categoryFilter !== 'All' && e.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const hay = `${e.merchant} ${e.notes} ${e.category} ${e.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'date-desc') return b.date.localeCompare(a.date);
      if (sortBy === 'amount-desc') return b.amount - a.amount;
      if (sortBy === 'amount-asc') return a.amount - b.amount;
      return a.merchant.localeCompare(b.merchant);
    });
  }, [expenses, search, categoryFilter, monthScope, selectedMonthKey, sortBy]);

  const filteredSum = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses],
  );

  const handleResetFilters = () => {
    setSearch('');
    setCategoryFilter('All');
    setMonthScope('all');
    onClearExternalCategory();
  };

  return (
    <div className="space-y-5">
      <QuickEntryBar
        categories={categories}
        currencyCode={currencyCode}
        currencySymbol={currencySymbol}
        onCommitExpenses={onCommitExpenses}
      />

      <section className="bg-white border border-[#E6E4DD] rounded-xl overflow-hidden">
        {/* Toolbar */}
        <div className="p-5 border-b border-[#E6E4DD] flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">Expense Ledger</h2>
              <p className="text-xs text-[#525866] mt-0.5 font-mono tabular-nums">
                {filteredExpenses.length}{' '}
                {filteredExpenses.length === 1 ? 'entry' : 'entries'} · Total{' '}
                {formatMoney(filteredSum, currencySymbol)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => exportExpensesToCsv(filteredExpenses, currencySymbol)}
                disabled={filteredExpenses.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#111827] bg-[#FAF9F6] hover:bg-[#F3F2EE] border border-[#E6E4DD] rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={onOpenNewManual}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D655E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Manual Entry</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-5 relative">
              <Search className="w-3.5 h-3.5 text-[#7C828D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search merchant, memo, or payment method"
                className="w-full pl-8 pr-8 py-2 text-xs bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] placeholder:text-[#7C828D] focus:outline-none focus:border-[#0F766E] focus:bg-white"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7C828D] hover:text-[#111827] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="md:col-span-3">
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  if (e.target.value === 'All') onClearExternalCategory();
                }}
                aria-label="Filter by category"
                className="w-full px-3 py-2 text-xs bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E]"
              >
                <option value="All">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 flex items-center p-1 bg-[#F3F2EE] rounded-lg">
              <button
                type="button"
                onClick={() => setMonthScope('selected')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  monthScope === 'selected'
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-[#525866] hover:text-[#111827]'
                }`}
              >
                {formatMonthLabel(selectedMonthKey).split(' ')[0]}
              </button>
              <button
                type="button"
                onClick={() => setMonthScope('all')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  monthScope === 'all'
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-[#525866] hover:text-[#111827]'
                }`}
              >
                All Time
              </button>
            </div>

            <div className="md:col-span-2">
              <div className="relative flex items-center">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#7C828D] absolute left-2.5 pointer-events-none" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  aria-label="Sort expenses"
                  className="w-full pl-8 pr-2.5 py-2 text-xs bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E]"
                >
                  <option value="date-desc">Newest First</option>
                  <option value="amount-desc">Highest Amount</option>
                  <option value="amount-asc">Lowest Amount</option>
                  <option value="merchant-asc">Merchant A–Z</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Table */}
        {filteredExpenses.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-[#111827]">
              No matching transactions found
            </p>
            <p className="text-xs text-[#7C828D] max-w-md mx-auto">
              Adjust your search, switch to All Time, or log a new expense above.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3.5 py-2 text-xs font-medium text-[#111827] bg-[#F3F2EE] hover:bg-[#E6E4DD] rounded-lg transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={onOpenNewManual}
                className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D655E] rounded-lg transition-colors cursor-pointer"
              >
                Add Expense
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E6E4DD] bg-[#FAF9F6] text-[11px] font-medium text-[#525866]">
                  <th className="py-2.5 px-5">Date</th>
                  <th className="py-2.5 px-4">Merchant & Details</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Payment & Source</th>
                  <th className="py-2.5 px-5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E4DD] text-xs">
                {filteredExpenses.map((exp) => (
                  <tr
                    key={exp.id}
                    onClick={() => onEditExpense(exp)}
                    className="hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-5 font-mono tabular-nums text-[#525866] whitespace-nowrap">
                      {formatDateFull(exp.date)}
                    </td>
                    <td className="py-3 px-4 min-w-[200px]">
                      <div className="font-medium text-[#111827] text-sm">{exp.merchant}</div>
                      {exp.notes && (
                        <div className="text-[#7C828D] truncate max-w-sm mt-0.5">
                          {exp.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#111827] whitespace-nowrap">
                      {exp.category}
                    </td>
                    <td className="py-3 px-4 text-[#7C828D] whitespace-nowrap">
                      <span>{exp.paymentMethod}</span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        {exp.source === 'natural_language'
                          ? 'AI Quick Entry'
                          : exp.source === 'receipt_scan'
                            ? 'Receipt Scan'
                            : 'Manual'}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums font-medium text-sm text-[#111827] whitespace-nowrap">
                      {formatMoney(exp.amount, currencySymbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
