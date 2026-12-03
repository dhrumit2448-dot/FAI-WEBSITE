import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  LayoutDashboard,
  ListOrdered,
  Menu,
  PieChart,
  Plus,
  Receipt,
  Settings,
  X,
} from 'lucide-react';
import { BudgetsView } from './components/BudgetsView';
import { ExpenseModal } from './components/ExpenseModal';
import { InsightsView } from './components/InsightsView';
import { OverviewView } from './components/OverviewView';
import { ReceiptScannerView } from './components/ReceiptScannerView';
import { SettingsView } from './components/SettingsView';
import { TransactionsView } from './components/TransactionsView';
import { generateSpendingInsights } from './lib/aiClient';
import { formatMonthLabel, getPreviousMonthKey } from './lib/format';
import {
  clearAllLedgerData,
  loadInitialStore,
  resetToDemoData,
  saveBudgets,
  saveCategories,
  saveExpenses,
  saveInsights,
  savePreferences,
} from './lib/storage';
import type {
  CategoryBudget,
  Expense,
  InsightsReport,
  NavSection,
  WorkspacePreferences,
} from './types/expense';

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: ListOrdered },
  { id: 'scanner', label: 'Receipt Scanner', icon: Receipt },
  { id: 'budgets', label: 'Budgets', icon: PieChart },
  { id: 'insights', label: 'AI Insights', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [budgets, setBudgets] = useState<CategoryBudget[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [preferences, setPreferences] = useState<WorkspacePreferences>({
    userName: 'Maya Lin',
    currencyCode: 'USD',
    currencySymbol: '$',
    monthlyOverallTarget: 3600,
  });
  const [insightsReport, setInsightsReport] = useState<InsightsReport | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(getCurrentMonthKey());
  const [ledgerCategoryFilter, setLedgerCategoryFilter] = useState<string>('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const [isGeneratingInsights, setIsGeneratingInsights] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const initial = loadInitialStore();
    setExpenses(initial.expenses);
    setBudgets(initial.budgets);
    setCategories(initial.categories);
    setPreferences(initial.preferences);
    setInsightsReport(initial.insights);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const availableMonths = useMemo(() => {
    const keys = new Set<string>([
      getCurrentMonthKey(),
      getPreviousMonthKey(getCurrentMonthKey()),
    ]);
    for (const e of expenses) {
      if (e.date.length >= 7) keys.add(e.date.slice(0, 7));
    }
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [expenses]);

  const handleCommitExpenses = (items: Omit<Expense, 'id' | 'createdAt'>[]) => {
    const nowIso = new Date().toISOString();
    const created: Expense[] = items.map((item, idx) => ({
      ...item,
      id: `exp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: nowIso,
    }));

    const next = [...created, ...expenses].sort((a, b) => b.date.localeCompare(a.date));
    setExpenses(next);
    saveExpenses(next);

    if (created.length === 1) {
      setToast(`Added ${created[0].merchant}`);
    } else {
      setToast(`Added ${created.length} expenses to ledger`);
    }
  };

  const handleSaveManualOrEdit = (
    data: Omit<Expense, 'id' | 'createdAt'>,
    existingId?: string,
  ) => {
    let next: Expense[];
    if (existingId) {
      next = expenses
        .map((e) => (e.id === existingId ? { ...e, ...data } : e))
        .sort((a, b) => b.date.localeCompare(a.date));
      setToast(`Updated ${data.merchant}`);
    } else {
      const created: Expense = {
        ...data,
        id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      next = [created, ...expenses].sort((a, b) => b.date.localeCompare(a.date));
      setToast(`Added ${data.merchant}`);
    }
    setExpenses(next);
    saveExpenses(next);
  };

  const handleDeleteExpense = (id: string) => {
    const next = expenses.filter((e) => e.id !== id);
    setExpenses(next);
    saveExpenses(next);
    setToast('Expense deleted');
  };

  const handleUpdateBudget = (category: string, monthlyLimit: number) => {
    const exists = budgets.some((b) => b.category === category);
    const next = exists
      ? budgets.map((b) => (b.category === category ? { ...b, monthlyLimit } : b))
      : [...budgets, { category, monthlyLimit, alertThresholdPct: 80 }];
    setBudgets(next);
    saveBudgets(next);
  };

  const handleUpdatePreferences = (next: WorkspacePreferences) => {
    setPreferences(next);
    savePreferences(next);
  };

  const handleAddCategory = (category: string) => {
    const nextCats = [...categories, category];
    setCategories(nextCats);
    saveCategories(nextCats);
    const nextBudgets = [...budgets, { category, monthlyLimit: 150, alertThresholdPct: 80 }];
    setBudgets(nextBudgets);
    saveBudgets(nextBudgets);
    setToast(`Added category "${category}"`);
  };

  const handleRemoveCategory = (category: string) => {
    const nextCats = categories.filter((c) => c !== category);
    setCategories(nextCats);
    saveCategories(nextCats);
    const nextExpenses = expenses.map((e) =>
      e.category === category ? { ...e, category: 'Other' } : e,
    );
    setExpenses(nextExpenses);
    saveExpenses(nextExpenses);
    setToast(`Removed category "${category}"`);
  };

  const handleResetDemo = () => {
    const snap = resetToDemoData();
    setExpenses(snap.expenses);
    setBudgets(snap.budgets);
    setCategories(snap.categories);
    setPreferences(snap.preferences);
    setInsightsReport(snap.insights);
    setSelectedMonthKey(getCurrentMonthKey());
    setToast('Demo dataset restored');
  };

  const handleClearAll = () => {
    const snap = clearAllLedgerData();
    setExpenses(snap.expenses);
    setBudgets(snap.budgets);
    setCategories(snap.categories);
    setPreferences(snap.preferences);
    setInsightsReport(snap.insights);
    setToast('All expenses cleared');
  };

  const handleRunAudit = async () => {
    if (isGeneratingInsights) return;
    setInsightsError(null);
    setIsGeneratingInsights(true);

    const priorMonthKey = getPreviousMonthKey(selectedMonthKey);
    const monthExpenses = expenses.filter((e) => e.date.startsWith(selectedMonthKey));
    const priorExpenses = expenses.filter((e) => e.date.startsWith(priorMonthKey));

    const curMap = new Map<string, number>();
    const prevMap = new Map<string, number>();
    for (const e of monthExpenses) curMap.set(e.category, (curMap.get(e.category) || 0) + e.amount);
    for (const e of priorExpenses) prevMap.set(e.category, (prevMap.get(e.category) || 0) + e.amount);

    const budgetMap = new Map(budgets.map((b) => [b.category, b.monthlyLimit]));
    const categorySummary = categories.map((cat) => ({
      category: cat,
      spent: Number((curMap.get(cat) || 0).toFixed(2)),
      priorMonthSpent: Number((prevMap.get(cat) || 0).toFixed(2)),
      budgetLimit: budgetMap.get(cat) || 150,
    }));

    const totalSpent = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const [year, month] = selectedMonthKey.split('-').map(Number);
    const now = new Date();
    const daysInMonth = year && month ? new Date(year, month, 0).getDate() : 30;
    const isCurrent = year === now.getFullYear() && month === now.getMonth() + 1;
    const dayOfMonth = isCurrent ? now.getDate() : daysInMonth;

    try {
      const report = await generateSpendingInsights({
        monthKey: selectedMonthKey,
        monthLabel: formatMonthLabel(selectedMonthKey),
        currencySymbol: preferences.currencySymbol,
        totalSpent: Number(totalSpent.toFixed(2)),
        overallTarget: preferences.monthlyOverallTarget,
        dayOfMonth,
        daysInMonth,
        categorySummary,
        recentTransactions: (monthExpenses.length > 0 ? monthExpenses : expenses)
          .slice(0, 60)
          .map((e) => ({
            merchant: e.merchant,
            amount: e.amount,
            date: e.date,
            category: e.category,
            notes: e.notes,
          })),
      });
      setInsightsReport(report);
      saveInsights(report);
      setToast('AI spending audit updated');
    } catch (err) {
      setInsightsError(err instanceof Error ? err.message : 'Unable to generate AI audit.');
    } finally {
      setIsGeneratingInsights(false);
    }
  };

  const handleNavigate = (section: NavSection, categoryFilter?: string) => {
    if (categoryFilter) {
      setLedgerCategoryFilter(categoryFilter);
    }
    setActiveNav(section);
    setMobileNavOpen(false);
  };

  const currentNavMeta = NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0];

  if (!hydrated) {
    return <div className="min-h-screen bg-[#FAF9F6]" />;
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111827] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between bg-white border-r border-[#E6E4DD] sticky top-0 h-screen">
        <div className="p-5 space-y-6">
          <div className="px-2">
            <a
              href="#overview"
              onClick={(e) => {
                e.preventDefault();
                handleNavigate('overview');
              }}
              className="font-display text-xl font-bold tracking-tight text-[#111827] whitespace-nowrap"
            >
              FinLedger
            </a>
          </div>

          <nav className="space-y-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#0F766E]/10 text-[#0F766E]'
                      : 'text-[#525866] hover:text-[#111827] hover:bg-[#FAF9F6]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#E6E4DD]">
          <div className="flex items-center gap-3 px-2 py-1">
            <img
              src="/src/assets/images/avatar_personal_user_1796315004912.jpg"
              alt={preferences.userName}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-[#E6E4DD] shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#111827] truncate">
                {preferences.userName}
              </p>
              <p className="text-xs text-[#7C828D] truncate">Personal Ledger</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#111827]/30"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-[#E6E4DD] flex flex-col justify-between z-10 p-5">
            <div className="space-y-6">
              <div className="flex items-center justify-between px-2">
                <span className="font-display text-xl font-bold tracking-tight text-[#111827]">
                  FinLedger
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation"
                  className="p-1.5 text-[#525866] hover:text-[#111827] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-[#0F766E]/10 text-[#0F766E]'
                          : 'text-[#525866] hover:text-[#111827] hover:bg-[#FAF9F6]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-[#E6E4DD] flex items-center gap-3 px-2">
              <img
                src="/src/assets/images/avatar_personal_user_1796315004912.jpg"
                alt={preferences.userName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-[#E6E4DD] shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#111827] truncate">
                  {preferences.userName}
                </p>
                <p className="text-xs text-[#7C828D] truncate">Personal Ledger</p>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-xs border-b border-[#E6E4DD] px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-[#525866] hover:text-[#111827] rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#7C828D] whitespace-nowrap">
                FinLedger
              </span>
              <span className="hidden sm:inline text-[#7C828D]" aria-hidden="true">
                /
              </span>
              <h1 className="font-display text-base sm:text-lg font-semibold text-[#111827] truncate">
                {currentNavMeta.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {(activeNav === 'overview' ||
              activeNav === 'transactions' ||
              activeNav === 'budgets' ||
              activeNav === 'insights') && (
              <select
                value={selectedMonthKey}
                onChange={(e) => setSelectedMonthKey(e.target.value)}
                aria-label="Select month"
                className="px-2.5 py-1.5 text-xs font-medium bg-white border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => handleNavigate('scanner')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111827] bg-white hover:bg-[#F3F2EE] border border-[#E6E4DD] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Scan Receipt</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingExpense(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D655E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Expense</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1320px] w-full mx-auto">
          {activeNav === 'overview' && (
            <OverviewView
              expenses={expenses}
              budgets={budgets}
              categories={categories}
              selectedMonthKey={selectedMonthKey}
              currencyCode={preferences.currencyCode}
              currencySymbol={preferences.currencySymbol}
              monthlyOverallTarget={preferences.monthlyOverallTarget}
              insightsReport={insightsReport}
              isGeneratingInsights={isGeneratingInsights}
              onCommitExpenses={handleCommitExpenses}
              onEditExpense={(exp) => {
                setEditingExpense(exp);
                setModalOpen(true);
              }}
              onNavigate={handleNavigate}
              onRunAudit={handleRunAudit}
            />
          )}

          {activeNav === 'transactions' && (
            <TransactionsView
              expenses={expenses}
              categories={categories}
              selectedMonthKey={selectedMonthKey}
              initialCategoryFilter={ledgerCategoryFilter}
              currencyCode={preferences.currencyCode}
              currencySymbol={preferences.currencySymbol}
              onClearExternalCategory={() => setLedgerCategoryFilter('')}
              onCommitExpenses={handleCommitExpenses}
              onEditExpense={(exp) => {
                setEditingExpense(exp);
                setModalOpen(true);
              }}
              onOpenNewManual={() => {
                setEditingExpense(null);
                setModalOpen(true);
              }}
            />
          )}

          {activeNav === 'scanner' && (
            <ReceiptScannerView
              categories={categories}
              currencyCode={preferences.currencyCode}
              currencySymbol={preferences.currencySymbol}
              onSaveReceiptExpense={(item) => handleCommitExpenses([item])}
              onViewLedger={() => handleNavigate('transactions')}
            />
          )}

          {activeNav === 'budgets' && (
            <BudgetsView
              expenses={expenses}
              budgets={budgets}
              categories={categories}
              selectedMonthKey={selectedMonthKey}
              currencySymbol={preferences.currencySymbol}
              monthlyOverallTarget={preferences.monthlyOverallTarget}
              onUpdateBudget={handleUpdateBudget}
              onUpdateOverallTarget={(target) =>
                handleUpdatePreferences({ ...preferences, monthlyOverallTarget: target })
              }
              onInspectCategory={(cat) => handleNavigate('transactions', cat)}
            />
          )}

          {activeNav === 'insights' && (
            <InsightsView
              selectedMonthKey={selectedMonthKey}
              currencySymbol={preferences.currencySymbol}
              insightsReport={insightsReport}
              isGenerating={isGeneratingInsights}
              error={insightsError}
              onDismissError={() => setInsightsError(null)}
              onRunAudit={handleRunAudit}
              onInspectCategory={(cat) => handleNavigate('transactions', cat)}
            />
          )}

          {activeNav === 'settings' && (
            <SettingsView
              preferences={preferences}
              categories={categories}
              expenses={expenses}
              onUpdatePreferences={handleUpdatePreferences}
              onAddCategory={handleAddCategory}
              onRemoveCategory={handleRemoveCategory}
              onResetDemo={handleResetDemo}
              onClearAll={handleClearAll}
            />
          )}
        </main>
      </div>

      {/* Add / Edit Slide-Over Drawer */}
      <ExpenseModal
        isOpen={modalOpen}
        editingExpense={editingExpense}
        categories={categories}
        currencyCode={preferences.currencyCode}
        currencySymbol={preferences.currencySymbol}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveManualOrEdit}
        onDelete={handleDeleteExpense}
      />

      {/* Ephemeral Action Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#111827] rounded-lg shadow-lg"
        >
          <Check className="w-3.5 h-3.5 text-[#34D399]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
