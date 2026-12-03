import React, { useMemo } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { formatMoney, formatMonthLabel, getPreviousMonthKey } from '../lib/format';
import type { CategoryBudget, Expense } from '../types/expense';

interface BudgetsViewProps {
  expenses: Expense[];
  budgets: CategoryBudget[];
  categories: string[];
  selectedMonthKey: string;
  currencySymbol: string;
  monthlyOverallTarget: number;
  onUpdateBudget: (category: string, monthlyLimit: number) => void;
  onUpdateOverallTarget: (target: number) => void;
  onInspectCategory: (category: string) => void;
}

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  expenses,
  budgets,
  categories,
  selectedMonthKey,
  currencySymbol,
  monthlyOverallTarget,
  onUpdateBudget,
  onUpdateOverallTarget,
  onInspectCategory,
}) => {
  const priorMonthKey = useMemo(() => getPreviousMonthKey(selectedMonthKey), [selectedMonthKey]);

  const rows = useMemo(() => {
    const curTotals = new Map<string, number>();
    const prevTotals = new Map<string, number>();

    for (const exp of expenses) {
      if (exp.date.startsWith(selectedMonthKey)) {
        curTotals.set(exp.category, (curTotals.get(exp.category) || 0) + exp.amount);
      } else if (exp.date.startsWith(priorMonthKey)) {
        prevTotals.set(exp.category, (prevTotals.get(exp.category) || 0) + exp.amount);
      }
    }

    const budgetMap = new Map(budgets.map((b) => [b.category, b]));

    return categories.map((cat) => {
      const budget = budgetMap.get(cat);
      const limit = budget?.monthlyLimit ?? 150;
      const thresholdPct = budget?.alertThresholdPct ?? 80;
      const spent = curTotals.get(cat) || 0;
      const priorSpent = prevTotals.get(cat) || 0;
      const pct = limit > 0 ? (spent / limit) * 100 : 0;
      const remaining = limit - spent;

      let status: 'over' | 'warning' | 'ok' = 'ok';
      if (limit > 0 && spent > limit) status = 'over';
      else if (limit > 0 && pct >= thresholdPct) status = 'warning';

      return {
        category: cat,
        limit,
        spent,
        priorSpent,
        pct,
        remaining,
        status,
      };
    });
  }, [expenses, budgets, categories, selectedMonthKey, priorMonthKey]);

  const totalSpent = useMemo(() => rows.reduce((s, r) => s + r.spent, 0), [rows]);
  const totalCategoryCaps = useMemo(() => rows.reduce((s, r) => s + r.limit, 0), [rows]);

  return (
    <div className="space-y-6">
      {/* Top Budget Summary Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E6E4DD] rounded-xl p-5">
          <p className="text-xs font-medium text-[#525866]">Overall Monthly Target</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-lg font-mono text-[#525866]">{currencySymbol}</span>
            <input
              type="number"
              min="100"
              step="50"
              value={monthlyOverallTarget}
              onChange={(e) => onUpdateOverallTarget(Math.max(0, Number(e.target.value) || 0))}
              aria-label="Overall monthly budget target"
              className="w-36 px-2.5 py-1 text-xl font-semibold font-mono tabular-nums bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
            />
          </div>
          <p className="mt-2 text-xs text-[#7C828D]">
            Sum of category caps: {formatMoney(totalCategoryCaps, currencySymbol)}
          </p>
        </div>

        <div className="bg-white border border-[#E6E4DD] rounded-xl p-5">
          <p className="text-xs font-medium text-[#525866]">
            {formatMonthLabel(selectedMonthKey)} Utilized
          </p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[#111827]">
            {formatMoney(totalSpent, currencySymbol)}
          </p>
          <p className="mt-2 text-xs text-[#7C828D] font-mono tabular-nums">
            {monthlyOverallTarget > 0
              ? `${((totalSpent / monthlyOverallTarget) * 100).toFixed(1)}% of monthly target`
              : 'Set a target to track pace'}
          </p>
        </div>

        <div className="bg-white border border-[#E6E4DD] rounded-xl p-5">
          <p className="text-xs font-medium text-[#525866]">Categories Flagged</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[#111827]">
            {rows.filter((r) => r.status !== 'ok').length}
          </p>
          <p className="mt-2 text-xs text-[#7C828D]">
            Over limit or above 80% threshold
          </p>
        </div>
      </section>

      {/* Category Caps Table */}
      <section className="bg-white border border-[#E6E4DD] rounded-xl overflow-hidden">
        <div className="p-5 border-b border-[#E6E4DD]">
          <h2 className="text-base font-semibold text-[#111827]">Category Monthly Caps</h2>
          <p className="text-xs text-[#525866] mt-0.5">
            Adjust any monthly cap directly; changes update your overview pace and AI audit immediately
          </p>
        </div>

        <div className="divide-y divide-[#E6E4DD]">
          {rows.map((row) => {
            const barWidth = Math.min(100, Math.max(2, row.pct));
            const statusText =
              row.status === 'over'
                ? 'Over Limit'
                : row.status === 'warning'
                  ? 'Approaching Cap'
                  : 'On Track';
            const statusColor =
              row.status === 'over'
                ? 'text-[#DC2626]'
                : row.status === 'warning'
                  ? 'text-[#D97706]'
                  : 'text-[#16A34A]';
            const barColor =
              row.status === 'over'
                ? '#DC2626'
                : row.status === 'warning'
                  ? '#D97706'
                  : '#0F766E';

            return (
              <div
                key={row.category}
                className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center"
              >
                <div className="lg:col-span-3">
                  <button
                    type="button"
                    onClick={() => onInspectCategory(row.category)}
                    className="text-sm font-medium text-[#111827] hover:text-[#0F766E] transition-colors text-left cursor-pointer"
                  >
                    {row.category}
                  </button>
                  <p className="text-xs text-[#7C828D] mt-0.5 font-mono tabular-nums">
                    Prior month: {formatMoney(row.priorSpent, currencySymbol)}
                  </p>
                </div>

                <div className="lg:col-span-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-[#111827] font-medium">
                      {formatMoney(row.spent, currencySymbol)} spent
                    </span>
                    <span className="text-[#525866]">
                      {row.remaining >= 0
                        ? `${formatMoney(row.remaining, currencySymbol)} left`
                        : `${formatMoney(Math.abs(row.remaining), currencySymbol)} over`}
                    </span>
                  </div>
                  <div className="h-2 bg-[#F3F2EE] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${row.spent === 0 ? 0 : barWidth}%`, backgroundColor: barColor }}
                    />
                  </div>
                </div>

                <div className="lg:col-span-2 flex items-center gap-1.5">
                  <span className={`inline-flex items-center gap-1 text-xs font-medium ${statusColor}`}>
                    {row.status === 'over' ? (
                      <AlertCircle className="w-3.5 h-3.5" />
                    ) : row.status === 'warning' ? (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>{statusText}</span>
                  </span>
                </div>

                <div className="lg:col-span-3 flex items-center justify-end gap-2">
                  <label className="text-xs text-[#7C828D] whitespace-nowrap">Monthly Cap:</label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-[#7C828D]">
                      {currencySymbol}
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="10"
                      value={row.limit}
                      onChange={(e) =>
                        onUpdateBudget(row.category, Math.max(0, Number(e.target.value) || 0))
                      }
                      aria-label={`${row.category} monthly cap`}
                      className="w-28 pl-6 pr-2.5 py-1.5 text-xs font-mono tabular-nums text-right bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
