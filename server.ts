import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_CANDIDATES = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
] as const;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

type GenerateParams = Parameters<GoogleGenAI['models']['generateContent']>[0];

async function generateWithModelFallback(
  ai: GoogleGenAI,
  params: {
    contents: GenerateParams['contents'];
    config: NonNullable<GenerateParams['config']>;
    thinkingLevel?: ThinkingLevel;
  },
) {
  let lastError: unknown;
  for (let mIdx = 0; mIdx < MODEL_CANDIDATES.length; mIdx++) {
    const model = MODEL_CANDIDATES[mIdx];
    const isLastModel = mIdx === MODEL_CANDIDATES.length - 1;
    const maxAttempts = isLastModel ? 2 : 1;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const useThinking = model === 'gemini-4-hydrogen' && params.thinkingLevel;
        const config = useThinking
          ? { ...params.config, thinkingConfig: { thinkingLevel: params.thinkingLevel } }
          : params.config;
        return await ai.models.generateContent({
          model,
          contents: params.contents,
          config,
        });
      } catch (err) {
        lastError = err;
        if (isTransientError(err)) {
          if (attempt < maxAttempts) {
            await new Promise((resolve) => setTimeout(resolve, 300));
          }
          continue;
        }
        throw err;
      }
    }
  }
  throw lastError;
}

function safeParseJson<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return fallback;
  return JSON.parse(cleaned) as T;
}

function extractReadableErrorMessage(raw: string): string {
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) return String(parsed.error.message);
    if (parsed?.message) return String(parsed.message);
  } catch {
    // ignore non-JSON message
  }
  return raw;
}

function handleGeminiError(err: unknown, res: express.Response) {
  const rawMessage = err instanceof Error ? err.message : 'Unknown AI service error';
  const cleanMessage = extractReadableErrorMessage(rawMessage);
  const statusMatch = rawMessage.match(/\b(400|401|403|404|429|500|503)\b/);
  const statusCode = statusMatch ? Number(statusMatch[1]) : 500;

  if (
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID') ||
    statusCode === 403
  ) {
    res.status(403).json({
      error: 'Gemini API access was denied. Please check your GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || statusCode === 429) {
    res.status(429).json({
      error: 'AI quota reached for the moment. Please wait a few seconds and try again.',
    });
    return;
  }
  if (rawMessage.includes('UNAVAILABLE') || statusCode === 503) {
    res.status(503).json({
      error: 'The AI service is temporarily experiencing high demand. Please try again in a few seconds.',
    });
    return;
  }
  if (statusCode === 404 || rawMessage.includes('NOT_FOUND')) {
    res.status(502).json({
      error: 'The configured AI model could not be reached. Please try again shortly.',
    });
    return;
  }

  res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
    error: cleanMessage,
  });
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 1. Natural-language expense parser
  app.post('/api/ai/parse-expense', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable AI parsing.',
      });
      return;
    }

    const { text, today, currency, categories } = req.body as {
      text?: string;
      today?: string;
      currency?: string;
      categories?: string[];
    };

    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      res.status(400).json({ error: 'Please enter an expense description to parse.' });
      return;
    }
    if (text.length > 1200) {
      res.status(400).json({ error: 'Input is too long. Please keep quick entry under 1,200 characters.' });
      return;
    }

    const validCategories =
      Array.isArray(categories) && categories.length > 0
        ? categories
        : [
            'Groceries',
            'Dining & Coffee',
            'Transport',
            'Housing & Utilities',
            'Shopping',
            'Subscriptions',
            'Health',
            'Entertainment',
            'Travel',
            'Other',
          ];

    const referenceDate = today || new Date().toISOString().slice(0, 10);
    const currencyCode = currency || 'USD';

    try {
      const response = await generateWithModelFallback(ai, {
        thinkingLevel: ThinkingLevel.LOW,
        contents: `Parse the following personal expense note into one or more structured expense records.
Reference today's date: ${referenceDate}
Default currency: ${currencyCode}
Allowed categories (pick the single closest match for each item): ${validCategories.join(', ')}
Allowed paymentMethod values: Card, Cash, Bank Transfer, Digital Wallet

Rules:
- ALWAYS extract at least one expense item whenever the user mentions any purchase, merchant, item, service, or number—even if there is no currency symbol (e.g., "lunch 15", "uber 32", "coffee 6.50").
- If the user mentions a purchase or merchant without any amount (e.g., "coffee at Blue Bottle" or "groceries"), STILL return an item with amount set to 0 so the user can fill in the price.
- If the user gives an amount and item without a specific store name (e.g., "45 lunch" or "20 taxi"), use a clean capitalized label like "Lunch" or "Taxi" as the merchant.
- If the user mentions multiple purchases (e.g. "$14 lunch at Sweetgreen and $28 Uber"), return multiple objects in the expenses array.
- Resolve relative dates like "yesterday", "last Friday", or "this morning" relative to ${referenceDate} in YYYY-MM-DD format. If no date is mentioned, use ${referenceDate}.
- Keep merchant names clean and human-readable (e.g., "Trader Joe's", "Sweetgreen", "Uber").
- Amounts must be non-negative numbers.
- If payment method is not stated, default to "Card" (never return "Unknown").

User input:
"""${text.trim()}"""`,
        config: {
          systemInstruction:
            'You are a precision personal finance parser. Extract amounts, clean merchant names, ISO dates, and best-fit categories strictly matching the provided schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              expenses: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    merchant: { type: Type.STRING, description: 'Clean merchant, payee, or item name' },
                    amount: { type: Type.NUMBER, description: 'Numeric expense amount (0 if omitted)' },
                    date: { type: Type.STRING, description: 'Date in YYYY-MM-DD format' },
                    category: { type: Type.STRING, description: 'One of the allowed category names' },
                    paymentMethod: {
                      type: Type.STRING,
                      description: 'Must be one of: Card, Cash, Bank Transfer, Digital Wallet',
                    },
                    notes: { type: Type.STRING, description: 'Short descriptive memo of what was purchased' },
                  },
                  required: ['merchant', 'amount', 'date', 'category', 'paymentMethod', 'notes'],
                },
              },
            },
            required: ['expenses'],
          },
        },
      });

      const parsed = safeParseJson(response.text, { expenses: [] });
      res.json(parsed);
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 2. Multimodal receipt photo & PDF scanner
  app.post('/api/ai/scan-receipt', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable receipt scanning.',
      });
      return;
    }

    const { base64Data, mimeType, categories, today } = req.body as {
      base64Data?: string;
      mimeType?: string;
      categories?: string[];
      today?: string;
    };

    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
    if (!base64Data || typeof base64Data !== 'string') {
      res.status(400).json({ error: 'Receipt file data is required.' });
      return;
    }
    if (!mimeType || !allowedMimes.has(mimeType)) {
      res.status(400).json({ error: 'Unsupported file format. Please upload a JPG, PNG, WebP, or PDF receipt.' });
      return;
    }

    const validCategories =
      Array.isArray(categories) && categories.length > 0
        ? categories
        : [
            'Groceries',
            'Dining & Coffee',
            'Transport',
            'Housing & Utilities',
            'Shopping',
            'Subscriptions',
            'Health',
            'Entertainment',
            'Travel',
            'Other',
          ];

    const referenceDate = today || new Date().toISOString().slice(0, 10);

    try {
      const response = await generateWithModelFallback(ai, {
        thinkingLevel: ThinkingLevel.LOW,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: `Extract the complete financial details from this receipt or invoice document.
Fallback date if missing or illegible: ${referenceDate}
Allowed categories (choose the closest match): ${validCategories.join(', ')}
Allowed paymentMethod values: Card, Cash, Bank Transfer, Digital Wallet

Return:
- merchant: clean store or vendor name
- date: YYYY-MM-DD
- total: final total paid
- subtotal: pre-tax subtotal (or total if not shown)
- tax: tax amount (0 if not shown)
- currency: 3-letter code like USD
- category: closest allowed category
- paymentMethod: Card, Cash, Bank Transfer, or Digital Wallet
- notes: short summary (include card last 4 digits or receipt number if visible)
- lineItems: array of individual purchased items with name and numeric amount
- confidenceNote: brief note mentioning if any part of the receipt was cut off or blurry, or "Clear read" if crisp.`,
            },
          ],
        },
        config: {
          systemInstruction:
            'You are an accurate receipt and invoice OCR extraction engine. Read every line item, tax, total, date, and merchant carefully without inventing figures.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              merchant: { type: Type.STRING },
              date: { type: Type.STRING },
              total: { type: Type.NUMBER },
              subtotal: { type: Type.NUMBER },
              tax: { type: Type.NUMBER },
              currency: { type: Type.STRING },
              category: { type: Type.STRING },
              paymentMethod: { type: Type.STRING },
              notes: { type: Type.STRING },
              confidenceNote: { type: Type.STRING },
              lineItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    amount: { type: Type.NUMBER },
                  },
                  required: ['name', 'amount'],
                },
              },
            },
            required: [
              'merchant',
              'date',
              'total',
              'subtotal',
              'tax',
              'currency',
              'category',
              'paymentMethod',
              'notes',
              'confidenceNote',
              'lineItems',
            ],
          },
        },
      });

      const parsed = safeParseJson(response.text, {});
      res.json(parsed);
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  // 3. AI spending insights & anomaly alerts
  app.post('/api/ai/insights', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to generate AI insights.',
      });
      return;
    }

    const {
      monthLabel,
      currencySymbol,
      totalSpent,
      overallTarget,
      dayOfMonth,
      daysInMonth,
      categorySummary,
      recentTransactions,
    } = req.body as {
      monthLabel?: string;
      currencySymbol?: string;
      totalSpent?: number;
      overallTarget?: number;
      dayOfMonth?: number;
      daysInMonth?: number;
      categorySummary?: Array<{
        category: string;
        spent: number;
        priorMonthSpent: number;
        budgetLimit: number;
      }>;
      recentTransactions?: Array<{
        merchant: string;
        amount: number;
        date: string;
        category: string;
        notes: string;
      }>;
    };

    if (!Array.isArray(recentTransactions) || recentTransactions.length === 0) {
      res.status(400).json({ error: 'Add at least one expense before running an AI spending audit.' });
      return;
    }

    try {
      const payloadSummary = JSON.stringify({
        monthLabel,
        currencySymbol,
        totalSpent,
        overallTarget,
        dayOfMonth,
        daysInMonth,
        categorySummary,
        recentTransactions: recentTransactions.slice(0, 80),
      });

      const response = await generateWithModelFallback(ai, {
        thinkingLevel: ThinkingLevel.MEDIUM,
        contents: `Analyze this personal spending ledger for ${monthLabel || 'the current month'} and produce actionable, grounded financial insights and anomaly alerts.

Data snapshot:
${payloadSummary}

Instructions:
- Cite ONLY merchants, categories, and dollar figures actually present in the snapshot above.
- Look for:
  1. Unusually large single charges or month-over-month category spikes (type: "anomaly", severity: "alert" or "warning").
  2. Categories pacing ahead of budget relative to day ${dayOfMonth || 1} of ${daysInMonth || 30} (type: "pace", severity: "warning" or "alert").
  3. Repeated merchants or recurring subscription charges (type: "recurring", severity: "info" or "warning").
  4. Concrete, friendly savings opportunities grounded in the user's actual habits (type: "tip", severity: "info").
- Produce 4 to 6 high-signal insights sorted with highest severity first.
- Keep titles concise (max 8 words) and summaries crisp (1-2 sentences).`,
        config: {
          systemInstruction:
            'You are a sharp, candid personal finance analyst. Deliver factual, grounded spending observations without generic fluff or invented numbers.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: {
                type: Type.STRING,
                description: 'Two crisp sentences summarizing overall spending pace and top priority.',
              },
              insights: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    type: { type: Type.STRING, description: 'One of: anomaly, recurring, pace, tip' },
                    severity: { type: Type.STRING, description: 'One of: alert, warning, info' },
                    summary: { type: Type.STRING },
                    relatedCategory: { type: Type.STRING },
                    relatedMerchant: { type: Type.STRING },
                    dollarImpact: {
                      type: Type.NUMBER,
                      description: 'Positive numeric dollar variance, spike, or potential monthly savings',
                    },
                  },
                  required: [
                    'title',
                    'type',
                    'severity',
                    'summary',
                    'relatedCategory',
                    'relatedMerchant',
                    'dollarImpact',
                  ],
                },
              },
            },
            required: ['executiveSummary', 'insights'],
          },
        },
      });

      const parsed = safeParseJson(response.text, { executiveSummary: '', insights: [] });
      res.json(parsed);
    } catch (err) {
      handleGeminiError(err, res);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FinLedger server running on http://0.0.0.0:${PORT}`);
  });
}

createApp();
