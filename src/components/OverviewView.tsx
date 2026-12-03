import React, { useMemo } from 'react';
import { AlertTriangle, ArrowUpRight, ChevronRight, RefreshCw, TrendingUp } from 'lucide-react';
import { CATEGORY_COLORS } from '../lib/demoData';
import {
  formatDateShort,
  formatMoney,
  formatMonthLabel,
  getPreviousMonthKey,
} from '../lib/format';
import type {
  CategoryBudget,
  Expense,
  InsightsReport,
  NavSection,
} from '../types/expense';
import { QuickEntryBar } from './QuickEntryBar';
import { SpendChart } from './SpendChart';

interface OverviewViewProps {
  expenses: Expense[];
  budgets: CategoryBudget[];
  categories: string[];
  selectedMonthKey: string;
  currencyCode: string;
  currencySymbol: string;
  monthlyOverallTarget: number;
  insightsReport: InsightsReport | null;
  isGeneratingInsights: boolean;
  onCommitExpenses: (items: Omit<Expense, 'id' | 'createdAt'>[]) => void;
  onEditExpense: (expense: Expense) => void;
  onNavigate: (section: NavSection, categoryFilter?: string) => void;
  onRunAudit: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  expenses,
  budgets,
  categories,
  selectedMonthKey,
  currencyCode,
  currencySymbol,
  monthlyOverallTarget,
  insightsReport,
  isGeneratingInsights,
  onCommitExpenses,
  onEditExpense,
  onNavigate,
  onRunAudit,
}) => {
  const priorMonthKey = useMemo(() => getPreviousMonthKey(selectedMonthKey), [selectedMonthKey]);

  const monthExpenses = useMemo(
    () =>
      expenses
        .filter((e) => e.date.startsWith(selectedMonthKey))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [expenses, selectedMonthKey],
  );

  const priorMonthExpenses = useMemo(
    () => expenses.filter((e) => e.date.startsWith(priorMonthKey)),
    [expenses, priorMonthKey],
  );

  const totalSpent = useMemo(
    () => monthExpenses.reduce((sum, e) => sum + e.amount, 0),
    [monthExpenses],
  );

  const priorTotalSpent = useMemo(
    () => priorMonthExpenses.reduce((sum, e) => sum + e.amount, 0),
    [priorMonthExpenses],
  );

  const remainingTarget = monthlyOverallTarget - totalSpent;
  const pctUsed = monthlyOverallTarget > 0 ? (totalSpent / monthlyOverallTarget) * 100 : 0;

  const dailySafeAllowance = useMemo(() => {
    const [year, month] = selectedMonthKey.split('-').map(Number);
    const now = new Date();
    const isCurrentMonth =
      year === now.getFullYear() && month === now.getMonth() + 1;
    const totalDays = year && month ? new Date(year, month, 0).getDate() : 30;
    const daysLeft = isCurrentMonth ? Math.max(1, totalDays - now.getDate() + 1) : totalDays;
    return Math.max(0, remainingTarget / daysLeft);
  }, [selectedMonthKey, remainingTarget]);

  const categoryRows = useMemo(() => {
    const map = new Map<string, number>();
    for (const exp of monthExpenses) {
      map.set(exp.category, (map.get(exp.category) || 0) + exp.amount);
    }
    const budgetMap = new Map(budgets.map((b) => [b.category, b.monthlyLimit]));

    return Array.from(map.entries())
      .map(([category, amount]) => {
        const limit = budgetMap.get(category) || 0;
        const share = totalSpent > 0 ? (amount / totalSpent) * 100 : 0;
        return { category, amount, limit, share };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [monthExpenses, budgets, totalSpent]);

  const alertInsights = useMemo(
    () =>
      (insightsReport?.insights || []).filter(
        (i) => i.severity === 'alert' || i.severity === 'warning',
      ),
    [insightsReport],
  );

  const avgTicket = monthExpenses.length > 0 ? totalSpent / monthExpenses.length : 0;

  return (
    <div className="space-y-6">
      {/* Quick NL Entry Bar */}
      <QuickEntryBar
        categories={categories}
        currencyCode={currencyCode}
        currencySymbol={currencySymbol}
        onCommitExpenses={onCommitExpenses}
      />

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E6E4DD] rounded-xl p-5">
          <p className="text-xs font-medium text-[#525866]">
            {formatMonthLabel(selectedMonthKey)} Spend
          </p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[#111827]">
            {formatMoney(totalSpent, currencySymbol)}
          </p>
          <p className="mt-2 text-xs text-[#7C828D] font-mono tabular-nums">
            {pctUsed.toFixed(0)}% of {formatMoney(monthlyOverallTarget, currencySymbol)} target
          </p>
        </div>

        <div className="bg-white border border-[#E6E4DD] rounded-xl p-5">
          <p className="text-xs font-medium text-[#525866]">Remaining Allowance</p>
          <p
            className={`mt-2 text-2xl font-semibold font-mono tabular-nums ${
              remainingTarget < 0 ? 'text-[#DC2626]' : 'text-[#111827]'
            }`}
          >
            {formatMoney(remainingTarget, currencySymbol)}
          </p>
          <p className="mt-2 text-xs text-[#7C828D] font-mono tabular-nums">
            {remainingTarget >= 0
              ? `${formatMoney(dailySafeAllowance, currencySymbol)} / day safe pace`
              : 'Over monthly budget target'}
          </p>
        </div>

        <div className="bg-white border border-[#E6E4DD] rounded-xl p-5">
          <p className="text-xs font-medium text-[#525866]">Transactions Logged</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-[#111827]">
            {monthExpenses.length}
          </p>
          <p className="mt-2 text-xs text-[#7C828D] font-mono tabular-nums">
            Avg {formatMoney(avgTicket, currencySymbol)} · Prior {formatMoney(priorTotalSpent, currencySymbol)}
          </p>
        </div>

        <div className="bg-white border border-[#E6E4DD] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#525866]">AI Anomaly & Pace Flags</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-semibold font-mono tabular-nums text-[#111827]">
                {alertInsights.length}
              </span>
              <span className="text-xs font-medium text-[#D97706]">
                {alertInsights.length === 1 ? 'Active Flag' : 'Active Flags'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('insights')}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#0D655E] transition-colors cursor-pointer"
          >
            <span>Inspect AI Insights</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Primary Chart + Category Mix Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7">
          <SpendChart
            expenses={expenses}
            selectedMonthKey={selectedMonthKey}
            priorMonthKey={priorMonthKey}
            monthlyTarget={monthlyOverallTarget}
            currencySymbol={currencySymbol}
          />
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E6E4DD] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#111827]">Category Mix</h2>
                <p className="text-xs text-[#525866] mt-0.5">
                  Click any category to filter the ledger
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('budgets')}
                className="text-xs font-medium text-[#0F766E] hover:text-[#0D655E] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Edit Caps
              </button>
            </div>

            {categoryRows.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#7C828D]">
                No spending recorded for {formatMonthLabel(selectedMonthKey)}.
              </div>
            ) : (
              <div className="divide-y divide-[#E6E4DD]">
                {categoryRows.slice(0, 6).map((row) => {
                  const barColor = CATEGORY_COLORS[row.category] || '#0F766E';
                  const budgetPct = row.limit > 0 ? Math.min(100, (row.amount / row.limit) * 100) : row.share;
                  const isOver = row.limit > 0 && row.amount > row.limit;
                  return (
                    <button
                      key={row.category}
                      type="button"
                      onClick={() => onNavigate('transactions', row.category)}
                      className="w-full py-2.5 text-left hover:bg-[#FAF9F6] transition-colors rounded-md px-1 -mx-1 cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#111827] group-hover:text-[#0F766E] transition-colors">
                          {row.category}
                        </span>
                        <span className="font-mono tabular-nums text-[#111827]">
                          {formatMoney(row.amount, currencySymbol)}
                          {row.limit > 0 && (
                            <span className="text-[#7C828D]">
                              {' '}
                              / {formatMoney(row.limit, currencySymbol)}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2.5">
                        <div className="flex-1 h-1.5 bg-[#F3F2EE] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.max(4, budgetPct)}%`,
                              backgroundColor: isOver ? '#DC2626' : barColor,
                            }}
                          />
                        </div>
                        <span className="text-[11px] font-mono tabular-nums text-[#7C828D] w-9 text-right">
                          {row.share.toFixed(0)}%
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Split: Recent Transactions & AI Insights */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E6E4DD] rounded-xl p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">Recent Activity</h2>
              <p className="text-xs text-[#525866] mt-0.5">
                Latest entries for {formatMonthLabel(selectedMonthKey)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#0D655E] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Full Ledger</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {monthExpenses.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm text-[#525866]">No expenses recorded this month yet.</p>
              <p className="text-xs text-[#7C828D]">
                Use Quick Natural-Language Entry above or scan a receipt to start.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E6E4DD]">
              {monthExpenses.slice(0, 6).map((exp) => (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => onEditExpense(exp)}
                  className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-[#FAF9F6] transition-colors px-2 -mx-2 rounded-lg cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#111827] truncate">{exp.merchant}</p>
                    <p className="text-xs text-[#7C828D] mt-0.5 truncate">
                      <span>{exp.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{formatDateShort(exp.date)}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{exp.paymentMethod}</span>
                    </p>
                  </div>
                  <span className="text-sm font-mono tabular-nums font-medium text-[#111827] shrink-0">
                    {formatMoney(exp.amount, currencySymbol)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E6E4DD] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#111827]">AI Audit Highlights</h2>
                <p className="text-xs text-[#525866] mt-0.5">
                  Automated anomaly & subscription review
                </p>
              </div>
              <button
                type="button"
                onClick={onRunAudit}
                disabled={isGeneratingInsights}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F766E] bg-[#0F766E]/8 hover:bg-[#0F766E]/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isGeneratingInsights ? 'animate-spin' : ''}`} />
                <span>{isGeneratingInsights ? 'Auditing' : 'Run Audit'}</span>
              </button>
            </div>

            {isGeneratingInsights ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-16 bg-[#F3F2EE] rounded-lg animate-pulse" />
                ))}
              </div>
            ) : !insightsReport || insightsReport.insights.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-sm text-[#525866]">No AI audit run yet.</p>
                <p className="text-xs text-[#7C828D]">
                  Click Run Audit to scan for spikes, recurring bills, and pace alerts.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E6E4DD]">
                {insightsReport.insights.slice(0, 3).map((ins) => {
                  const sevLabel =
                    ins.severity === 'alert'
                      ? 'Alert'
                      : ins.severity === 'warning'
                        ? 'Warning'
                        : 'Insight';
                  const sevClass =
                    ins.severity === 'alert'
                      ? 'text-[#DC2626]'
                      : ins.severity === 'warning'
                        ? 'text-[#D97706]'
                        : 'text-[#0F766E]';
                  return (
                    <div key={ins.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className={`inline-flex items-center gap-1 font-medium ${sevClass}`}>
                          {ins.severity === 'info' ? (
                            <TrendingUp className="w-3.5 h-3.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {ins.type.charAt(0).toUpperCase() + ins.type.slice(1)} · {sevLabel}
                          </span>
                        </span>
                        {ins.dollarImpact > 0 && (
                          <span className="font-mono tabular-nums text-[#525866]">
                            {formatMoney(ins.dollarImpact, currencySymbol)}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-[#111827] mt-1">{ins.title}</p>
                      <p className="text-xs text-[#525866] mt-0.5 leading-relaxed">
                        {ins.summary}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('insights')}
            className="mt-4 pt-3 border-t border-[#E6E4DD] w-full flex items-center justify-between text-xs font-medium text-[#0F766E] hover:text-[#0D655E] cursor-pointer"
          >
            <span>Open full AI Insights report</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    </div>
  );
};
