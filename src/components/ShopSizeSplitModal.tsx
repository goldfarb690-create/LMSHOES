import { CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { formatBDT } from '../lib/api';
import type { Product } from '../types';
import { RichTextEditor } from './RichTextEditor';

interface ShopSizeSplitModalProps {
  product: Product | null;
  studioImagePresets: Array<{ label: string; url: string }>;
  apiFetch: <T>(url: string, options?: RequestInit) => Promise<T>;
  tr: (bn: string, en: string) => string;
  onClose: () => void;
  onSuccessRefresh: () => Promise<void>;
  onError: (msg: string | null) => void;
  onToast: (msg: string) => void;
}

interface SizeSelectionRow {
  rowId: string;
  size: string;
  quantity: string;
}

const QUICK_SIZES = ['38', '39', '40', '41', '42', '43', '44', '45'];

function createSizeRow(size = '', qty = ''): SizeSelectionRow {
  return {
    rowId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    size,
    quantity: qty,
  };
}

function isUnsizedValue(sz?: string | null): boolean {
  const clean = (sz || '').trim().toUpperCase();
  return clean === '' || clean === '—' || clean === 'CARTON' || clean === 'ASSORTED';
}

export const ShopSizeSplitModal: React.FC<ShopSizeSplitModalProps> = ({
  product,
  studioImagePresets,
  apiFetch,
  tr,
  onClose,
  onSuccessRefresh,
  onError,
  onToast,
}) => {
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [retailPrice, setRetailPrice] = useState('');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [sizeRows, setSizeRows] = useState<SizeSelectionRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const sourceVariant = useMemo(() => {
    if (!product) return null;
    return product.variants.find((v) => isUnsizedValue(v.size)) || null;
  }, [product]);

  useEffect(() => {
    if (!product) return;
    setImageUrl(product.imageUrl || studioImagePresets[0]?.url || '');
    setDescription(product.description || '');
    const sampleVar = sourceVariant || product.variants[0];
    setRetailPrice(sampleVar?.retailPrice ? String(sampleVar.retailPrice) : '');
    setWholesalePrice(
      sampleVar?.wholesalePrice ? String(sampleVar.wholesalePrice) : ''
    );
    setLocalError(null);
    if (product.shopSizes && product.shopSizes.length > 0) {
      setSizeRows(
        product.shopSizes.map((s) => createSizeRow(s.size, String(s.qty)))
      );
    } else if (product.totalAvailable > 0) {
      setSizeRows([
        createSizeRow('40', ''),
        createSizeRow('41', ''),
        createSizeRow('42', ''),
        createSizeRow('43', ''),
      ]);
    } else {
      setSizeRows([]);
    }
  }, [product, sourceVariant, studioImagePresets]);

  const sourceAvailable = product ? product.totalAvailable : 0;

  const totalAssigned = useMemo(
    () =>
      sizeRows.reduce(
        (sum, r) => sum + Math.max(0, Math.trunc(Number(r.quantity || 0))),
        0
      ),
    [sizeRows]
  );

  const remainingStock = Math.max(0, sourceAvailable - totalAssigned);

  if (!product) return null;

  const handleToggleQuickSize = (sz: string) => {
    const target = sz.trim().toUpperCase();
    setSizeRows((prev) => {
      const exists = prev.some((r) => r.size.trim().toUpperCase() === target);
      if (exists) {
        return prev.filter((r) => r.size.trim().toUpperCase() !== target);
      }
      const next = [...prev, createSizeRow(sz, '')];
      return next.sort((a, b) => {
        const na = Number(a.size);
        const nb = Number(b.size);
        if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
        return 0;
      });
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const activeSizeRows = sizeRows.filter(
      (r) => r.size.trim() !== '' || r.quantity.trim() !== ''
    );

    const seen = new Set<string>();
    const payloadSizes: Array<{
      size: string;
      quantity: number;
      shopQty: number;
    }> = [];

    for (const r of activeSizeRows) {
      const sz = r.size.trim().toUpperCase();
      const qty = Math.trunc(Number(r.quantity || 0));
      if (!sz && qty > 0) {
        setLocalError(
          tr(
            'অনুগ্রহ করে সব পরিমাণের পাশে সাইজ লিখুন।',
            'Please enter a size for every quantity.'
          )
        );
        return;
      }
      if (!sz || qty <= 0) continue;
      if (sz === 'CARTON') {
        setLocalError(
          tr(
            'শপ পেজে দেখানোর জন্য নির্দিষ্ট সাইজ (যেমন: 40, 41, 42) দিন।',
            'Use specific sizes (like 40, 41, 42) for the website shop.'
          )
        );
        return;
      }
      if (seen.has(sz)) {
        setLocalError(
          tr(`সাইজ "${sz}" দুইবার লেখা হয়েছে।`, `Size "${sz}" is listed twice.`)
        );
        return;
      }
      seen.add(sz);
      payloadSizes.push({ size: sz, quantity: qty, shopQty: qty });
    }

    if (payloadSizes.length > 0 && sourceAvailable <= 0) {
      setLocalError(
        tr(
          'এই পণ্যে পর্যাপ্ত গুদাম স্টক নেই।',
          'No warehouse stock remaining for this product.'
        )
      );
      return;
    }

    const totalMoving = payloadSizes.reduce((s, r) => s + r.quantity, 0);
    if (totalMoving > sourceAvailable) {
      setLocalError(
        tr(
          `মোট নির্বাচিত পরিমাণ (${totalMoving} জোড়া) উপলব্ধ স্টক (${sourceAvailable} জোড়া)-এর চেয়ে বেশি হতে পারবে না।`,
          `Total selected (${totalMoving} pairs) exceeds available stock (${sourceAvailable} pairs).`
        )
      );
      return;
    }

    setSaving(true);
    try {
      await apiFetch('/api/admin/shop-stock/split-sizes', {
        method: 'POST',
        body: JSON.stringify({
          productId: product.id,
          imageUrl: imageUrl.trim(),
          description,
          retailPrice: retailPrice.trim() !== '' ? Number(retailPrice) : undefined,
          wholesalePrice:
            wholesalePrice.trim() !== '' ? Number(wholesalePrice) : undefined,
          sourceVariantId: sourceVariant?.id || null,
          sizes: payloadSizes,
        }),
      });

      onToast(
        payloadSizes.length > 0
          ? tr(
              `"${product.title}"-এর ${payloadSizes.length}টি সাইজ (${totalMoving} জোড়া) শপ পেজে লাইভ করা হয়েছে।`,
              `Published ${payloadSizes.length} sizes (${totalMoving} pairs) for "${product.title}" on Website Shop.`
            )
          : tr(
              `"${product.title}"-এর ছবি ও মূল্য আপডেট হয়েছে।`,
              `Updated photo & prices for "${product.title}".`
            )
      );
      onClose();
      await onSuccessRefresh();
    } catch (err: any) {
      const msg =
        err?.message ||
        tr('সাইজ ও ছবি সেভ করা যায়নি।', 'Failed to save size selection.');
      setLocalError(msg);
      onError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white border border-zinc-200 rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={imageUrl || product.imageUrl}
              alt={product.title}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-cover border border-zinc-200 bg-zinc-50 shrink-0"
            />
            <div className="min-w-0">
              <h3 className="font-display text-base font-bold text-zinc-900 truncate">
                {tr(
                  'হোম / শপ পেজের জন্য সাইজ ও ছবি সেট করুন',
                  'Select Sizes & Photo for Home / Shop Page'
                )}
              </h3>
              <p className="text-xs text-zinc-500 truncate">
                {product.title} · {tr('মোট গুদাম স্টক:', 'Total Stock:')}{' '}
                <span className="font-mono font-semibold text-zinc-800">
                  {product.totalAvailable} {tr('জোড়া', 'pairs')}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={tr('বন্ধ করুন', 'Close')}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {localError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {localError}
            </div>
          )}

          {/* Photo & Prices */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {tr('স্টুডিও ছবি বাছুন', 'Product Photo')}
              </label>
              <select
                value={
                  studioImagePresets.some((p) => p.url === imageUrl)
                    ? imageUrl
                    : ''
                }
                onChange={(e) => {
                  if (e.target.value) setImageUrl(e.target.value);
                }}
                className="w-full min-h-[40px] px-3 text-xs border border-zinc-200 rounded-xl bg-white"
              >
                <option value="">
                  {tr('-- কাস্টম / বর্তমান ছবি --', '-- Custom / Current --')}
                </option>
                {studioImagePresets.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {tr('খুচরা দাম (৳)', 'Retail Price (৳)')}
              </label>
              <input
                type="number"
                min={0}
                value={retailPrice}
                onChange={(e) => setRetailPrice(e.target.value)}
                className="w-full min-h-[40px] px-3 text-sm font-mono tabular-nums border border-zinc-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {tr('পাইকারি দাম (৳)', 'Wholesale Price (৳)')}
              </label>
              <input
                type="number"
                min={0}
                value={wholesalePrice}
                onChange={(e) => setWholesalePrice(e.target.value)}
                className="w-full min-h-[40px] px-3 text-sm font-mono tabular-nums border border-zinc-200 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              {tr('কাস্টম ছবির URL (ঐচ্ছিক)', 'Custom Image URL (Optional)')}
            </label>
            <input
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://... or /src/assets/..."
              className="w-full min-h-[38px] px-3 text-xs font-mono border border-zinc-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              {tr(
                'পণ্যের তথ্য / বিবরণ (Rich Text Editor)',
                'Product Info / Description (Rich Text Editor)'
              )}
            </label>
            <RichTextEditor
              value={description}
              onChange={setDescription}
              placeholder={tr(
                'জুতার চামড়া, সোল, ফিটিং বা শপ পেজের বিস্তারিত তথ্য লিখুন...',
                'Write material, sole details, fit notes, and product info...'
              )}
            />
          </div>

          {/* Simple Size & Qty Selection */}
          <div className="border-t border-zinc-200 pt-4 space-y-3">
            <div>
              <h4 className="text-sm font-bold text-zinc-900">
                {tr(
                  'শপ / হোম পেজের জন্য সাইজ ও পরিমাণ সিলেক্ট করুন',
                  'Select Sizes & Quantities for Website Shop'
                )}
              </h4>
              <p className="text-xs text-zinc-500 mt-0.5">
                {sourceAvailable > 0
                  ? tr(
                      `আপনার গুদামে ${sourceAvailable} জোড়া আছে — এখান থেকে যে কয়েকটা সাইজ ও পরিমাণ দেবেন শুধু সেগুলোই ওয়েবসাইট শপে দেখাবে; ইনভেন্টরি লিস্টে কোনো আলাদা সাইজ বা বিভাজন তৈরি হবে না।`,
                      `You have ${sourceAvailable} pairs in warehouse stock. Only the sizes & quantities selected here will show on Website Shop; your Inventory List remains intact without splitting.`
                    )
                  : tr(
                      'এই প্রোডাক্টে বর্তমানে কোনো গুদাম স্টক নেই। চাইলে উপরে ছবি ও দাম আপডেট করতে পারেন।',
                      'No warehouse stock remaining for this product. You can still update the photo and prices above.'
                    )}
              </p>
            </div>

            {sourceAvailable > 0 && (
              <>
                <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs">
                  <div>
                    <span className="text-zinc-500 block">
                      {tr('উপলব্ধ মূল স্টক', 'Available Stock')}
                    </span>
                    <span className="font-mono font-bold text-zinc-900 text-sm tabular-nums">
                      {sourceAvailable} {tr('জোড়া', 'pairs')}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">
                      {tr('শপের জন্য নির্বাচিত', 'Selected for Shop')}
                    </span>
                    <span
                      className={`font-mono font-bold text-sm tabular-nums ${
                        totalAssigned > sourceAvailable
                          ? 'text-rose-600'
                          : 'text-[#4F46E5]'
                      }`}
                    >
                      {totalAssigned} {tr('জোড়া', 'pairs')}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">
                      {tr('বাকি স্টক (সাইজ ছাড়া)', 'Remaining Stock')}
                    </span>
                    <span className="font-mono font-bold text-emerald-700 text-sm tabular-nums">
                      {remainingStock} {tr('জোড়া', 'pairs')}
                    </span>
                  </div>
                </div>

                {/* Quick Size Toggle Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-zinc-500 mr-1">
                    {tr('দ্রুত সাইজ সিলেক্ট:', 'Toggle sizes:')}
                  </span>
                  {QUICK_SIZES.map((sz) => {
                    const selected = sizeRows.some(
                      (r) => r.size.trim().toUpperCase() === sz
                    );
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => handleToggleQuickSize(sz)}
                        title={
                          selected
                            ? tr('ক্লিক করলে আনসিলেক্ট হবে', 'Click to unselect')
                            : tr('ক্লিক করলে যোগ হবে', 'Click to select')
                        }
                        className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-lg border cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                        }`}
                      >
                        {selected ? sz : `+${sz}`}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      setSizeRows((prev) => [...prev, createSizeRow('', '')])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-lg cursor-pointer ml-auto"
                  >
                    <Plus className="w-3 h-3" />
                    {tr('নতুন সারি', 'Add Row')}
                  </button>
                </div>

                {/* Card-Row Stepper Layout */}
                {sizeRows.length === 0 ? (
                  <div className="bg-zinc-50 border border-dashed border-zinc-200 rounded-2xl py-6 px-4 text-center text-xs text-zinc-500">
                    {tr(
                      'উপরের সাইজ বাটনগুলোতে ক্লিক করে সাইজ সিলেক্ট করুন অথবা "+ নতুন সারি" ব্যবহার করুন।',
                      'Click a size button above to select sizes or use "+ Add Row".'
                    )}
                  </div>
                ) : (
                  <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-3.5 space-y-2.5">
                    <div className="hidden sm:grid grid-cols-12 gap-2.5 text-[11px] font-medium text-zinc-500 px-1">
                      <span className="col-span-3">{tr('বক্স', 'Slot')}</span>
                      <span className="col-span-4">{tr('সাইজ', 'Size')}</span>
                      <span className="col-span-5">{tr('পরিমাণ (জোড়া)', 'Qty (Pairs)')}</span>
                    </div>

                    {sizeRows.map((row, idx) => {
                      const numericQty =
                        row.quantity.trim() === ''
                          ? 0
                          : Math.max(0, Math.trunc(Number(row.quantity) || 0));
                      const maxForThisRow = numericQty + remainingStock;

                      return (
                        <div
                          key={row.rowId}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center bg-white border border-zinc-200 rounded-xl p-2.5 sm:px-3 sm:py-2"
                        >
                          <div className="sm:col-span-3 flex items-center justify-between gap-1.5">
                            <span className="text-xs font-mono font-semibold text-zinc-600">
                              {tr(`সাইজ #${idx + 1}`, `Slot #${idx + 1}`)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setSizeRows((prev) =>
                                  prev.filter((r) => r.rowId !== row.rowId)
                                )
                              }
                              title={tr('সারি মুছুন', 'Remove row')}
                              className="w-6 h-6 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="sm:col-span-4">
                            <input
                              type="text"
                              value={row.size}
                              placeholder="40"
                              onChange={(e) => {
                                const val = e.target.value;
                                setLocalError(null);
                                setSizeRows((prev) =>
                                  prev.map((r) =>
                                    r.rowId === row.rowId ? { ...r, size: val } : r
                                  )
                                );
                              }}
                              className="w-full min-h-[40px] px-3 py-1.5 text-sm font-mono border border-zinc-200 rounded-lg focus:outline-none focus:border-[#4F46E5]"
                            />
                          </div>

                          <div className="sm:col-span-5">
                            <div className="flex items-center border border-zinc-200 rounded-lg overflow-hidden bg-white">
                              <button
                                type="button"
                                aria-label={tr('পরিমাণ কমান', 'Decrease quantity')}
                                disabled={numericQty <= 0}
                                onClick={() => {
                                  const nextVal = Math.max(0, numericQty - 1);
                                  setLocalError(null);
                                  setSizeRows((prev) =>
                                    prev.map((r) =>
                                      r.rowId === row.rowId
                                        ? {
                                            ...r,
                                            quantity:
                                              nextVal === 0 ? '' : String(nextVal),
                                          }
                                        : r
                                    )
                                  );
                                }}
                                className="w-9 h-[40px] flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer shrink-0"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                min={0}
                                max={maxForThisRow}
                                value={row.quantity}
                                placeholder="0"
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  setLocalError(null);
                                  setSizeRows((prev) =>
                                    prev.map((r) =>
                                      r.rowId === row.rowId
                                        ? { ...r, quantity: raw }
                                        : r
                                    )
                                  );
                                }}
                                className="w-full h-[40px] text-center font-mono text-sm font-semibold border-x border-zinc-200 focus:outline-none"
                              />
                              <button
                                type="button"
                                aria-label={tr('পরিমাণ বাড়ান', 'Increase quantity')}
                                disabled={totalAssigned >= sourceAvailable}
                                onClick={() => {
                                  const nextVal = Math.min(maxForThisRow, numericQty + 1);
                                  setLocalError(null);
                                  setSizeRows((prev) =>
                                    prev.map((r) =>
                                      r.rowId === row.rowId
                                        ? { ...r, quantity: String(nextVal) }
                                        : r
                                    )
                                  );
                                }}
                                className="w-9 h-[40px] flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer shrink-0"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-zinc-200">
            <p className="text-[11px] text-zinc-500">
              {retailPrice
                ? `${tr('শপে খুচরা মূল্য:', 'Shop Retail Price:')} ${formatBDT(
                    Number(retailPrice)
                  )}`
                : ''}
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl cursor-pointer"
              >
                {tr('বাতিল', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={saving || totalAssigned > sourceAvailable}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer shadow-sm disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {saving
                  ? tr('সেভ হচ্ছে...', 'Saving...')
                  : totalAssigned > 0
                  ? tr(
                      `শপে সেভ করুন (${totalAssigned} জোড়া)`,
                      `Save to Shop (${totalAssigned} pairs)`
                    )
                  : tr('ছবি ও দাম সেভ করুন', 'Save Photo & Prices')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
