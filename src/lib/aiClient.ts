import type {
  InsightSeverity,
  InsightType,
  InsightsReport,
  ParsedExpenseDraft,
  PaymentMethod,
  ScannedReceiptResult,
} from '../types/expense';

function normalizePaymentMethod(value: string): PaymentMethod {
  const lower = (value || '').toLowerCase();
  if (lower.includes('cash')) return 'Cash';
  if (lower.includes('bank') || lower.includes('transfer') || lower.includes('ach')) {
    return 'Bank Transfer';
  }
  if (lower.includes('wallet') || lower.includes('apple') || lower.includes('google') || lower.includes('venmo')) {
    return 'Digital Wallet';
  }
  return 'Card';
}

async function parseApiResponse(res: Response, fallbackMessage: string) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 404 || res.status === 405) {
      throw new Error(
        'AI backend routes require running the Express server (GitHub Pages hosts static files only).',
      );
    }
    throw new Error(data.error || `${fallbackMessage} (${res.status}).`);
  }
  return data;
}

export async function parseNaturalLanguageExpense(params: {
  text: string;
  today: string;
  currency: string;
  categories: string[];
}): Promise<ParsedExpenseDraft[]> {
  const res = await fetch('/api/ai/parse-expense', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = await parseApiResponse(res, 'Failed to parse expense');

  const rawList = Array.isArray(data.expenses) ? data.expenses : [];
  return rawList.map((item: Record<string, unknown>, idx: number) => ({
    id: `draft-${Date.now()}-${idx}`,
    merchant: String(item.merchant || 'Expense'),
    amount: Math.max(0, Number(item.amount) || 0),
    date: String(item.date || params.today),
    category: params.categories.includes(String(item.category))
      ? String(item.category)
      : params.categories[0] || 'Other',
    paymentMethod: normalizePaymentMethod(String(item.paymentMethod || 'Card')),
    notes: String(item.notes || ''),
  }));
}

export async function scanReceiptDocument(params: {
  base64Data: string;
  mimeType: string;
  categories: string[];
  today: string;
}): Promise<ScannedReceiptResult> {
  const res = await fetch('/api/ai/scan-receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = await parseApiResponse(res, 'Receipt scanning failed');

  return {
    merchant: String(data.merchant || 'Unknown Merchant'),
    date: String(data.date || params.today),
    total: Math.max(0, Number(data.total) || 0),
    subtotal: Math.max(0, Number(data.subtotal) || 0),
    tax: Math.max(0, Number(data.tax) || 0),
    currency: String(data.currency || 'USD'),
    category: params.categories.includes(String(data.category))
      ? String(data.category)
      : params.categories[0] || 'Other',
    paymentMethod: normalizePaymentMethod(String(data.paymentMethod || 'Card')),
    notes: String(data.notes || ''),
    confidenceNote: String(data.confidenceNote || 'Clear read'),
    lineItems: Array.isArray(data.lineItems)
      ? data.lineItems.map((li: Record<string, unknown>) => ({
          name: String(li.name || 'Item'),
          amount: Number(li.amount) || 0,
        }))
      : [],
  };
}

export async function generateSpendingInsights(params: {
  monthKey: string;
  monthLabel: string;
  currencySymbol: string;
  totalSpent: number;
  overallTarget: number;
  dayOfMonth: number;
  daysInMonth: number;
  categorySummary: Array<{
    category: string;
    spent: number;
    priorMonthSpent: number;
    budgetLimit: number;
  }>;
  recentTransactions: Array<{
    merchant: string;
    amount: number;
    date: string;
    category: string;
    notes: string;
  }>;
}): Promise<InsightsReport> {
  const res = await fetch('/api/ai/insights', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = await parseApiResponse(res, 'Failed to generate spending insights');

  const nowIso = new Date().toISOString();
  const validTypes = new Set<InsightType>(['anomaly', 'recurring', 'pace', 'tip']);
  const validSeverities = new Set<InsightSeverity>(['alert', 'warning', 'info']);

  const rawInsights = Array.isArray(data.insights) ? data.insights : [];
  return {
    monthKey: params.monthKey,
    generatedAt: nowIso,
    executiveSummary: String(data.executiveSummary || ''),
    insights: rawInsights.map((item: Record<string, unknown>, idx: number) => {
      const rawType = String(item.type || 'tip').toLowerCase() as InsightType;
      const rawSev = String(item.severity || 'info').toLowerCase() as InsightSeverity;
      return {
        id: `ins-${Date.now()}-${idx}`,
        title: String(item.title || 'Spending observation'),
        type: validTypes.has(rawType) ? rawType : 'tip',
        severity: validSeverities.has(rawSev) ? rawSev : 'info',
        summary: String(item.summary || ''),
        relatedCategory: String(item.relatedCategory || 'Other'),
        relatedMerchant: String(item.relatedMerchant || ''),
        dollarImpact: Math.max(0, Number(item.dollarImpact) || 0),
        generatedAt: nowIso,
      };
    }),
  };
}
