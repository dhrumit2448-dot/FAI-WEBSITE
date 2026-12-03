export type PaymentMethod = 'Card' | 'Cash' | 'Bank Transfer' | 'Digital Wallet';

export type ExpenseSource = 'manual' | 'natural_language' | 'receipt_scan';

export interface LineItem {
  name: string;
  amount: number;
}

export interface Expense {
  id: string;
  merchant: string;
  amount: number;
  currency: string;
  date: string; // YYYY-MM-DD
  category: string;
  paymentMethod: PaymentMethod;
  notes: string;
  source: ExpenseSource;
  lineItems?: LineItem[];
  receiptImageUrl?: string;
  createdAt: string;
}

export interface CategoryBudget {
  category: string;
  monthlyLimit: number;
  alertThresholdPct: number;
}

export type InsightType = 'anomaly' | 'recurring' | 'pace' | 'tip';
export type InsightSeverity = 'alert' | 'warning' | 'info';

export interface SpendingInsight {
  id: string;
  title: string;
  type: InsightType;
  severity: InsightSeverity;
  summary: string;
  relatedCategory: string;
  relatedMerchant: string;
  dollarImpact: number;
  generatedAt: string;
}

export interface InsightsReport {
  executiveSummary: string;
  insights: SpendingInsight[];
  generatedAt: string;
  monthKey: string;
}

export interface WorkspacePreferences {
  userName: string;
  currencyCode: string;
  currencySymbol: string;
  monthlyOverallTarget: number;
}

export interface ParsedExpenseDraft {
  id: string;
  merchant: string;
  amount: number;
  date: string;
  category: string;
  paymentMethod: PaymentMethod;
  notes: string;
}

export interface ScannedReceiptResult {
  merchant: string;
  date: string;
  total: number;
  subtotal: number;
  tax: number;
  currency: string;
  category: string;
  paymentMethod: PaymentMethod;
  notes: string;
  confidenceNote: string;
  lineItems: LineItem[];
}

export type NavSection =
  | 'overview'
  | 'transactions'
  | 'scanner'
  | 'budgets'
  | 'insights'
  | 'settings';
