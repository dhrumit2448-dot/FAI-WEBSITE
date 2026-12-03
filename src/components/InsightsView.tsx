import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Info,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { formatMoney, formatMonthLabel } from '../lib/format';
import type { InsightsReport, InsightType } from '../types/expense';

interface InsightsViewProps {
  selectedMonthKey: string;
  currencySymbol: string;
  insightsReport: InsightsReport | null;
  isGenerating: boolean;
  error: string | null;
  onDismissError: () => void;
  onRunAudit: () => void;
  onInspectCategory: (category: string) => void;
}

type FilterOption = 'all' | InsightType;

export const InsightsView: React.FC<InsightsViewProps> = ({
  selectedMonthKey,
  currencySymbol,
  insightsReport,
  isGenerating,
  error,
  onDismissError,
  onRunAudit,
  onInspectCategory,
}) => {
  const [filter, setFilter] = useState<FilterOption>('all');

  const filteredInsights = useMemo(() => {
    const items = insightsReport?.insights || [];
    if (filter === 'all') return items;
    return items.filter((item) => item.type === filter);
  }, [insightsReport, filter]);

  const filterTabs: { id: FilterOption; label: string }[] = [
    { id: 'all', label: 'All Findings' },
    { id: 'anomaly', label: 'Anomalies' },
    { id: 'recurring', label: 'Recurring' },
    { id: 'pace', label: 'Budget Pace' },
    { id: 'tip', label: 'Savings Tips' },
  ];

  const typeLabel = (t: InsightType) => {
    if (t === 'anomaly') return 'Anomaly';
    if (t === 'recurring') return 'Recurring';
    if (t === 'pace') return 'Budget Pace';
    return 'Savings Tip';
  };

  return (
    <div className="space-y-6">
      {/* Header Control Bar */}
      <section className="bg-white border border-[#E6E4DD] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-[#111827]">
            AI Spending Audit — {formatMonthLabel(selectedMonthKey)}
          </h2>
          <p className="text-xs text-[#525866]">
            {insightsReport
              ? `Last updated ${new Date(insightsReport.generatedAt).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}`
              : 'Run an AI audit to detect spending anomalies, subscription increases, and budget pace risks.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onRunAudit}
          disabled={isGenerating}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Analyzing Ledger</span>
            </>
          ) : (
            <>
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Run Fresh AI Audit</span>
            </>
          )}
        </button>
      </section>

      {error && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl">
          <span>{error}</span>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss error"
            className="shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {isGenerating ? (
        <div className="bg-white border border-[#E6E4DD] rounded-xl p-6 space-y-4">
          <div className="h-5 w-1/3 bg-[#F3F2EE] rounded animate-pulse" />
          <div className="h-14 bg-[#F3F2EE] rounded-lg animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-32 bg-[#F3F2EE] rounded-lg animate-pulse" />
            ))}
          </div>
        </div>
      ) : !insightsReport ? (
        <div className="bg-white border border-[#E6E4DD] rounded-xl p-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#111827]">No audit report generated yet</p>
          <p className="text-xs text-[#7C828D] max-w-md mx-auto">
            Click Run Fresh AI Audit above to analyze your transactions against prior-month baselines and category budgets.
          </p>
        </div>
      ) : (
        <>
          {/* Executive Summary */}
          {insightsReport.executiveSummary && (
            <section className="bg-white border border-[#E6E4DD] rounded-xl p-6">
              <p className="text-xs font-medium text-[#525866]">Executive Summary</p>
              <p className="mt-2 text-sm text-[#111827] leading-relaxed max-w-4xl">
                {insightsReport.executiveSummary}
              </p>
            </section>
          )}

          {/* Filter Tabs + Insights List */}
          <section className="bg-white border border-[#E6E4DD] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E6E4DD] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3F2EE] rounded-lg">
                {filterTabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === tab.id
                        ? 'bg-white text-[#111827] shadow-xs'
                        : 'text-[#525866] hover:text-[#111827]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <span className="text-xs text-[#7C828D] font-mono tabular-nums">
                {filteredInsights.length}{' '}
                {filteredInsights.length === 1 ? 'finding' : 'findings'}
              </span>
            </div>

            {filteredInsights.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#7C828D]">
                No findings under this filter. Switch to All Findings or run a fresh audit.
              </div>
            ) : (
              <div className="divide-y divide-[#E6E4DD]">
                {filteredInsights.map((ins) => {
                  const isAlert = ins.severity === 'alert';
                  const isWarning = ins.severity === 'warning';
                  const sevText = isAlert ? 'Alert' : isWarning ? 'Warning' : 'Informational';
                  const sevColor = isAlert
                    ? 'text-[#DC2626]'
                    : isWarning
                      ? 'text-[#D97706]'
                      : 'text-[#0F766E]';

                  return (
                    <div
                      key={ins.id}
                      className="p-5 flex flex-col md:flex-row md:items-start justify-between gap-4"
                    >
                      <div className="space-y-1.5 max-w-3xl">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className={`inline-flex items-center gap-1.5 font-medium ${sevColor}`}>
                            {isAlert ? (
                              <AlertCircle className="w-3.5 h-3.5" />
                            ) : isWarning ? (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            ) : (
                              <Info className="w-3.5 h-3.5" />
                            )}
                            <span>{sevText}</span>
                          </span>
                          <span aria-hidden="true" className="text-[#7C828D]">
                            ·
                          </span>
                          <span className="text-[#525866]">{typeLabel(ins.type)}</span>
                          {ins.relatedCategory && (
                            <>
                              <span aria-hidden="true" className="text-[#7C828D]">
                                ·
                              </span>
                              <span className="text-[#525866]">{ins.relatedCategory}</span>
                            </>
                          )}
                          {ins.relatedMerchant && (
                            <>
                              <span aria-hidden="true" className="text-[#7C828D]">
                                ·
                              </span>
                              <span className="text-[#525866]">{ins.relatedMerchant}</span>
                            </>
                          )}
                        </div>

                        <h3 className="text-base font-semibold text-[#111827]">{ins.title}</h3>
                        <p className="text-sm text-[#525866] leading-relaxed">{ins.summary}</p>
                      </div>

                      <div className="flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
                        {ins.dollarImpact > 0 && (
                          <span className="text-base font-mono tabular-nums font-semibold text-[#111827]">
                            {formatMoney(ins.dollarImpact, currencySymbol)}
                          </span>
                        )}
                        {ins.relatedCategory && (
                          <button
                            type="button"
                            onClick={() => onInspectCategory(ins.relatedCategory)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#0D655E] whitespace-nowrap cursor-pointer"
                          >
                            <span>Inspect in Ledger</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
