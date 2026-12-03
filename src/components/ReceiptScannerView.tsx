import React, { useRef, useState } from 'react';
import {
  Check,
  FileText,
  Loader2,
  Plus,
  Receipt,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { scanReceiptDocument } from '../lib/aiClient';
import { SAMPLE_RECEIPT_PRESETS } from '../lib/demoData';
import { formatMoney, getTodayIso } from '../lib/format';
import type {
  Expense,
  LineItem,
  PaymentMethod,
  ScannedReceiptResult,
} from '../types/expense';

interface ReceiptScannerViewProps {
  categories: string[];
  currencyCode: string;
  currencySymbol: string;
  onSaveReceiptExpense: (item: Omit<Expense, 'id' | 'createdAt'>) => void;
  onViewLedger: () => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['Card', 'Digital Wallet', 'Bank Transfer', 'Cash'];

function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

export const ReceiptScannerView: React.FC<ReceiptScannerViewProps> = ({
  categories,
  currencyCode,
  currencySymbol,
  onSaveReceiptExpense,
  onViewLedger,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState<string>('');
  const [previewMime, setPreviewMime] = useState<string>('');

  const [draft, setDraft] = useState<ScannedReceiptResult | null>(null);

  const runScan = async (base64Data: string, mimeType: string) => {
    setError(null);
    setSavedBanner(null);
    setIsScanning(true);
    try {
      const result = await scanReceiptDocument({
        base64Data,
        mimeType,
        categories,
        today: getTodayIso(),
      });
      setDraft(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to scan receipt right now.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleFile = async (file: File) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setError('Please upload a JPG, PNG, WebP image or a PDF receipt.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File size exceeds 10 MB. Please choose a smaller receipt file.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    setPreviewName(file.name);
    setPreviewMime(file.type);

    const base64Data = await fileToBase64(file);
    await runScan(base64Data, file.type);
  };

  const handleSampleClick = async (sample: (typeof SAMPLE_RECEIPT_PRESETS)[number]) => {
    setError(null);
    setSavedBanner(null);
    setPreviewUrl(sample.imageUrl);
    setPreviewName(`${sample.title}.jpg`);
    setPreviewMime(sample.mimeType);
    setIsScanning(true);

    try {
      const resp = await fetch(sample.imageUrl);
      if (!resp.ok) throw new Error('Could not load sample receipt image.');
      const blob = await resp.blob();
      const base64Data = await fileToBase64(blob);
      await runScan(base64Data, sample.mimeType);
    } catch (err) {
      setIsScanning(false);
      setError(err instanceof Error ? err.message : 'Failed to load sample receipt.');
    }
  };

  const updateLineItem = (idx: number, patch: Partial<LineItem>) => {
    if (!draft) return;
    const next = draft.lineItems.map((item, i) => (i === idx ? { ...item, ...patch } : item));
    setDraft({ ...draft, lineItems: next });
  };

  const addLineItem = () => {
    if (!draft) return;
    setDraft({
      ...draft,
      lineItems: [...draft.lineItems, { name: 'Item', amount: 0 }],
    });
  };

  const removeLineItem = (idx: number) => {
    if (!draft) return;
    setDraft({
      ...draft,
      lineItems: draft.lineItems.filter((_, i) => i !== idx),
    });
  };

  const handleConfirmSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;

    onSaveReceiptExpense({
      merchant: draft.merchant.trim() || 'Receipt Merchant',
      amount: Math.max(0.01, Number(draft.total) || 0),
      currency: draft.currency || currencyCode,
      date: draft.date || getTodayIso(),
      category: draft.category,
      paymentMethod: draft.paymentMethod,
      notes: draft.notes.trim(),
      source: 'receipt_scan',
      lineItems: draft.lineItems.filter((li) => li.name.trim().length > 0),
    });

    setSavedBanner(
      `Saved ${draft.merchant} (${formatMoney(draft.total, currencySymbol)}) to your ledger.`,
    );
    setDraft(null);
  };

  return (
    <div className="space-y-6">
      {savedBanner && (
        <div className="bg-white border border-[#0F766E]/30 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-[#111827]">
            <Check className="w-4 h-4 text-[#16A34A]" />
            <span>{savedBanner}</span>
          </div>
          <button
            type="button"
            onClick={onViewLedger}
            className="text-xs font-medium text-[#0F766E] hover:text-[#0D655E] cursor-pointer"
          >
            View in Transactions
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Dropzone + Sample Receipts + Document Preview */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-[#E6E4DD] rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">Upload Receipt or PDF</h2>
              <p className="text-xs text-[#525866] mt-0.5">
                AI reads merchant, tax, line items, date, and payment card automatically
              </p>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleFile(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`border border-dashed rounded-xl p-7 text-center transition-colors cursor-pointer ${
                isDragging
                  ? 'border-[#0F766E] bg-[#0F766E]/5'
                  : 'border-[#D5D2C8] bg-[#FAF9F6] hover:border-[#0F766E]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                  e.target.value = '';
                }}
              />
              <Upload className="w-6 h-6 text-[#0F766E] mx-auto mb-2.5" />
              <p className="text-sm font-medium text-[#111827]">
                Drop receipt photo or PDF here
              </p>
              <p className="text-xs text-[#7C828D] mt-1">
                JPG, PNG, WebP, or PDF up to 10 MB · Click to browse
              </p>
            </div>

            {/* Instant sample receipts */}
            <div className="pt-2 border-t border-[#E6E4DD]">
              <p className="text-xs font-medium text-[#525866] mb-2.5">
                Or test immediately with a sample receipt
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SAMPLE_RECEIPT_PRESETS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    disabled={isScanning}
                    onClick={() => handleSampleClick(sample)}
                    className="flex items-center gap-3 p-2.5 text-left bg-[#FAF9F6] hover:bg-[#F3F2EE] border border-[#E6E4DD] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <img
                      src={sample.imageUrl}
                      alt={sample.title}
                      referrerPolicy="no-referrer"
                      className="w-10 h-12 object-cover rounded border border-[#E6E4DD] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#111827] truncate">
                        {sample.title}
                      </p>
                      <p className="text-[11px] text-[#7C828D] truncate mt-0.5">
                        {sample.subtitle}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {previewUrl && (
            <div className="bg-white border border-[#E6E4DD] rounded-xl p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <p className="text-xs font-medium text-[#525866] truncate">{previewName}</p>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl(null);
                    setDraft(null);
                  }}
                  className="text-xs text-[#7C828D] hover:text-[#111827] cursor-pointer"
                >
                  Clear
                </button>
              </div>
              {previewMime === 'application/pdf' ? (
                <div className="py-10 px-4 bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-center space-y-2">
                  <FileText className="w-8 h-8 text-[#0F766E] mx-auto" />
                  <p className="text-xs font-medium text-[#111827]">{previewName}</p>
                  <p className="text-[11px] text-[#7C828D]">PDF Document Ready</p>
                </div>
              ) : (
                <img
                  src={previewUrl}
                  alt="Uploaded receipt preview"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[380px] object-contain rounded-lg bg-[#FAF9F6] border border-[#E6E4DD]"
                />
              )}
            </div>
          )}
        </div>

        {/* Right: Extracted Review Form */}
        <div className="lg:col-span-7 bg-white border border-[#E6E4DD] rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E6E4DD]">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                Extracted Expense Details
              </h2>
              <p className="text-xs text-[#525866] mt-0.5">
                Verify extracted totals and line items before committing to your ledger
              </p>
            </div>
            {draft?.confidenceNote && (
              <span className="text-xs text-[#525866]">{draft.confidenceNote}</span>
            )}
          </div>

          {error && (
            <div className="mt-4 flex items-center justify-between gap-3 px-4 py-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss error"
                className="shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {isScanning ? (
            <div className="py-10 space-y-4">
              <div className="flex items-center gap-2.5 text-sm font-medium text-[#0F766E]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Reading merchant, line items, and tax from receipt...</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="h-10 bg-[#F3F2EE] rounded-lg animate-pulse" />
                <div className="h-10 bg-[#F3F2EE] rounded-lg animate-pulse" />
                <div className="h-10 bg-[#F3F2EE] rounded-lg animate-pulse" />
                <div className="h-10 bg-[#F3F2EE] rounded-lg animate-pulse" />
              </div>
              <div className="h-28 bg-[#F3F2EE] rounded-lg animate-pulse" />
            </div>
          ) : !draft ? (
            <div className="py-16 text-center space-y-2.5">
              <Receipt className="w-8 h-8 text-[#7C828D] mx-auto" />
              <p className="text-sm font-medium text-[#111827]">No receipt scanned yet</p>
              <p className="text-xs text-[#7C828D] max-w-sm mx-auto">
                Upload a photo or PDF on the left, or click one of the sample receipts to see instant extraction.
              </p>
            </div>
          ) : (
            <form onSubmit={handleConfirmSave} className="mt-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1.5">
                    Merchant
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.merchant}
                    onChange={(e) => setDraft({ ...draft, merchant: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1.5">
                    Total Paid ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={draft.total}
                    onChange={(e) =>
                      setDraft({ ...draft, total: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1.5">
                    Receipt Date
                  </label>
                  <input
                    type="date"
                    required
                    value={draft.date}
                    onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1.5">
                    Category
                  </label>
                  <select
                    value={draft.category}
                    onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1.5">
                    Payment Method
                  </label>
                  <select
                    value={draft.paymentMethod}
                    onChange={(e) =>
                      setDraft({ ...draft, paymentMethod: e.target.value as PaymentMethod })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#525866] mb-1.5">
                    Subtotal / Tax Breakdown
                  </label>
                  <div className="px-3 py-2 text-xs font-mono tabular-nums bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#525866]">
                    Subtotal {formatMoney(draft.subtotal, currencySymbol)} · Tax{' '}
                    {formatMoney(draft.tax, currencySymbol)}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#525866] mb-1.5">Notes</label>
                <input
                  type="text"
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E6E4DD] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F766E] focus:bg-white"
                />
              </div>

              {/* Itemized Line Items */}
              <div className="pt-3 border-t border-[#E6E4DD] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#525866]">
                    Line Items ({draft.lineItems.length})
                  </span>
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#0D655E] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                {draft.lineItems.length > 0 && (
                  <div className="space-y-2">
                    {draft.lineItems.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => updateLineItem(idx, { name: e.target.value })}
                          className="flex-1 px-2.5 py-1.5 text-xs bg-[#FAF9F6] border border-[#E6E4DD] rounded-md text-[#111827] focus:outline-none focus:border-[#0F766E]"
                        />
                        <input
                          type="number"
                          step="0.01"
                          value={item.amount}
                          onChange={(e) =>
                            updateLineItem(idx, { amount: parseFloat(e.target.value) || 0 })
                          }
                          className="w-24 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#FAF9F6] border border-[#E6E4DD] rounded-md text-[#111827] text-right focus:outline-none focus:border-[#0F766E]"
                        />
                        <button
                          type="button"
                          onClick={() => removeLineItem(idx)}
                          aria-label="Remove line item"
                          className="p-1.5 text-[#7C828D] hover:text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[#E6E4DD] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="px-4 py-2 text-xs font-medium text-[#525866] hover:text-[#111827] cursor-pointer"
                >
                  Discard
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D655E] rounded-lg transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Confirm & Save Expense</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
