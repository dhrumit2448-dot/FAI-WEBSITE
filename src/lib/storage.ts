import type {
  CategoryBudget,
  Expense,
  InsightsReport,
  WorkspacePreferences,
} from '../types/expense';
import {
  buildDemoExpenses,
  buildDemoInsights,
  DEFAULT_BUDGETS,
  DEFAULT_CATEGORIES,
  DEFAULT_PREFERENCES,
} from './demoData';

const STORAGE_KEYS = {
  version: 'finledger_schema_version',
  expenses: 'finledger_expenses_v1',
  budgets: 'finledger_budgets_v1',
  categories: 'finledger_categories_v1',
  preferences: 'finledger_preferences_v1',
  insights: 'finledger_insights_v1',
};

const CURRENT_SCHEMA_VERSION = '1.0.0';

function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export interface StoreSnapshot {
  expenses: Expense[];
  budgets: CategoryBudget[];
  categories: string[];
  preferences: WorkspacePreferences;
  insights: InsightsReport | null;
}

export function loadInitialStore(): StoreSnapshot {
  try {
    const version = localStorage.getItem(STORAGE_KEYS.version);
    const rawExpenses = localStorage.getItem(STORAGE_KEYS.expenses);

    if (version !== CURRENT_SCHEMA_VERSION || rawExpenses === null) {
      return resetToDemoData();
    }

    const expenses: Expense[] = JSON.parse(rawExpenses);
    const budgets: CategoryBudget[] = JSON.parse(
      localStorage.getItem(STORAGE_KEYS.budgets) || JSON.stringify(DEFAULT_BUDGETS),
    );
    const categories: string[] = JSON.parse(
      localStorage.getItem(STORAGE_KEYS.categories) || JSON.stringify(DEFAULT_CATEGORIES),
    );
    const preferences: WorkspacePreferences = JSON.parse(
      localStorage.getItem(STORAGE_KEYS.preferences) || JSON.stringify(DEFAULT_PREFERENCES),
    );
    const rawInsights = localStorage.getItem(STORAGE_KEYS.insights);
    const insights: InsightsReport | null = rawInsights ? JSON.parse(rawInsights) : null;

    return { expenses, budgets, categories, preferences, insights };
  } catch {
    return resetToDemoData();
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage write errors in restricted browsing contexts
  }
}

function safeRemoveItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors in restricted browsing contexts
  }
}

export function saveExpenses(expenses: Expense[]): void {
  safeSetItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
}

export function saveBudgets(budgets: CategoryBudget[]): void {
  safeSetItem(STORAGE_KEYS.budgets, JSON.stringify(budgets));
}

export function saveCategories(categories: string[]): void {
  safeSetItem(STORAGE_KEYS.categories, JSON.stringify(categories));
}

export function savePreferences(preferences: WorkspacePreferences): void {
  safeSetItem(STORAGE_KEYS.preferences, JSON.stringify(preferences));
}

export function saveInsights(insights: InsightsReport | null): void {
  if (!insights) {
    safeRemoveItem(STORAGE_KEYS.insights);
    return;
  }
  safeSetItem(STORAGE_KEYS.insights, JSON.stringify(insights));
}

export function resetToDemoData(): StoreSnapshot {
  const expenses = buildDemoExpenses();
  const budgets = [...DEFAULT_BUDGETS];
  const categories = [...DEFAULT_CATEGORIES];
  const preferences = { ...DEFAULT_PREFERENCES };
  const insights = buildDemoInsights(getCurrentMonthKey());

  safeSetItem(STORAGE_KEYS.version, CURRENT_SCHEMA_VERSION);
  saveExpenses(expenses);
  saveBudgets(budgets);
  saveCategories(categories);
  savePreferences(preferences);
  saveInsights(insights);

  return { expenses, budgets, categories, preferences, insights };
}

export function clearAllLedgerData(): StoreSnapshot {
  const expenses: Expense[] = [];
  const budgets = [...DEFAULT_BUDGETS];
  const categories = [...DEFAULT_CATEGORIES];
  const preferences = { ...DEFAULT_PREFERENCES };
  const insights: InsightsReport | null = null;

  safeSetItem(STORAGE_KEYS.version, CURRENT_SCHEMA_VERSION);
  saveExpenses(expenses);
  saveBudgets(budgets);
  saveCategories(categories);
  savePreferences(preferences);
  saveInsights(null);

  return { expenses, budgets, categories, preferences, insights };
}
