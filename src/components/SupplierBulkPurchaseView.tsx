import {
  CheckCircle2,
  ClipboardList,
  PackagePlus,
  Plus,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { formatBDT } from '../lib/api';
import type {
  InvoiceMemo,
  Product,
  Supplier,
  SupplierSummaryRow,
} from '../types';

export interface BulkPurchaseDraftRow {
  rowId: string;
  existingProductId: number | null;
  title: string;
  category: string;
  gender: string;
  color: string;
  imageUrl: string;
  quantity: string;
  costPrice: string;
  retailPrice: string;
  wholesalePrice: string;
}

interface SupplierBulkPurchaseViewProps {
  suppliersList: Supplier[];
  supplierSummaries?: SupplierSummaryRow[];
  products: Product[];
  studioImagePresets: Array<{ label: string; url: string }>;
  apiFetch: <T>(url: string, options?: RequestInit) => Promise<T>;
  tr: (bn: string, en: string) => string;
  onSuccessRefresh: () => Promise<void>;
  onMemoGenerated?: (memo: InvoiceMemo) => void;
  onNavigate: (
    section: 'supplier-table' | 'inventory' | 'product-table' | 'add-supplier'
  ) => void;
  onError: (msg: string | null) => void;
  onToast: (msg: string) => void;
}

const CATEGORY_OPTIONS = [
  'Sneakers',
  'Oxford',
  'Loafer',
  'Sandal',
  'Boot',
  'Slipper',
  'Sports',
  'Kids',
];

function createEmptyBulkRow(defaultImageUrl: string): BulkPurchaseDraftRow {
  return {
    rowId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    existingProductId: null,
    title: '',
    category: 'Sneakers',
    gender: 'MEN',
    color: 'Assorted',
    imageUrl: defaultImageUrl,
    quantity: '',
    costPrice: '',
    retailPrice: '',
    wholesalePrice: '',
  };
}

export const SupplierBulkPurchaseView: React.FC<SupplierBulkPurchaseViewProps> = ({
  suppliersList,
  supplierSummaries = [],
  products,
  studioImagePresets,
  apiFetch,
  tr,
  onSuccessRefresh,
  onMemoGenerated,
  onNavigate,
  onError,
  onToast,
}) => {
  const defaultImage =
    studioImagePresets[0]?.url ||
    '/src/assets/images/shoe_oxford_black_1795959576222.jpg';

  const [supplierName, setSupplierName] = useState('');
  const [supplierId, setSupplierId] = useState<number | null>(null);
  const [supplierDropdownOpen, setSupplierDropdownOpen] = useState(false);
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [purchaseNote, setPurchaseNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [rows, setRows] = useState<BulkPurchaseDraftRow[]>(() => [
    createEmptyBulkRow(defaultImage),
    createEmptyBulkRow(defaultImage),
    createEmptyBulkRow(defaultImage),
  ]);

  const [activeProductSuggestRowId, setActiveProductSuggestRowId] = useState<
    string | null
  >(null);

  const supplierSuggestions = useMemo(() => {
    const q = supplierName.trim().toLowerCase();
    if (!q) return suppliersList.slice(0, 8);
    return suppliersList
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.companyName.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [suppliersList, supplierName]);

  const updateRow = (
    rowId: string,
    patch: Partial<BulkPurchaseDraftRow>
  ) => {
    setRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r))
    );
  };

  const addRows = (count = 1) => {
    setRows((prev) => [
      ...prev,
      ...Array.from({ length: count }, () => createEmptyBulkRow(defaultImage)),
    ]);
  };

  const removeRow = (rowId: string) => {
    setRows((prev) => {
      if (prev.length <= 1) {
        return [createEmptyBulkRow(defaultImage)];
      }
      return prev.filter((r) => r.rowId !== rowId);
    });
  };

  const selectExistingProductForRow = (rowId: string, prod: Product) => {
    const firstVar =
      prod.variants.find((v) => {
        const sz = v.size.trim().toUpperCase();
        return sz === '' || sz === '—' || sz === 'CARTON' || sz === 'ASSORTED';
      }) || prod.variants[0];
    updateRow(rowId, {
      existingProductId: prod.id,
      title: prod.title,
      category: prod.category || 'Sneakers',
      gender: prod.gender || 'MEN',
      color: firstVar?.color || 'Assorted',
      imageUrl: prod.imageUrl || defaultImage,
      costPrice: firstVar?.costPrice ? String(firstVar.costPrice) : '',
      retailPrice: firstVar?.retailPrice ? String(firstVar.retailPrice) : '',
      wholesalePrice: firstVar?.wholesalePrice
        ? String(firstVar.wholesalePrice)
        : '',
    });
    setActiveProductSuggestRowId(null);
  };

  const matchedSupplierSummary = useMemo(() => {
    if (supplierId) {
      return supplierSummaries.find((s) => s.id === supplierId) || null;
    }
    const cleanName = supplierName.trim().toLowerCase();
    if (!cleanName) return null;
    return (
      supplierSummaries.find(
        (s) => s.name.trim().toLowerCase() === cleanName
      ) || null
    );
  }, [supplierSummaries, supplierId, supplierName]);

  const previousDue = Math.max(0, matchedSupplierSummary?.dueAmount || 0);

  const summary = useMemo(() => {
    let validModels = 0;
    let totalPairs = 0;
    let totalCost = 0;
    for (const r of rows) {
      const qty = Math.max(0, Math.trunc(Number(r.quantity || 0)));
      const cost = Math.max(0, Math.trunc(Number(r.costPrice || 0)));
      if (r.title.trim() && qty > 0) {
        validModels += 1;
        totalPairs += qty;
        totalCost += qty * cost;
      }
    }
    const cleanPaid = Math.max(0, Math.trunc(Number(paidAmount || 0)));
    const totalPayableWithPrevious = totalCost + previousDue;
    const dueAmount = Math.max(0, totalPayableWithPrevious - cleanPaid);
    return {
      validModels,
      totalPairs,
      totalCost,
      previousDue,
      totalPayableWithPrevious,
      paid: cleanPaid,
      dueAmount,
    };
  }, [rows, paidAmount, previousDue]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onError(null);

    if (!supplierId && !supplierName.trim()) {
      onError(
        tr(
          'অনুগ্রহ করে সাপ্লায়ারের নাম নির্বাচন বা লিখুন।',
          'Please select or type a supplier name.'
        )
      );
      return;
    }

    const activeRows = rows.filter(
      (r) =>
        r.title.trim() !== '' ||
        r.quantity.trim() !== '' ||
        r.costPrice.trim() !== '' ||
        r.retailPrice.trim() !== '' ||
        r.wholesalePrice.trim() !== ''
    );

    if (activeRows.length === 0) {
      onError(
        tr(
          'অন্তত একটি প্রোডাক্টের নাম ও জোড়া সংখ্যা দিন।',
          'Enter at least one product name and pair quantity.'
        )
      );
      return;
    }

    for (let i = 0; i < activeRows.length; i++) {
      const r = activeRows[i];
      const qty = Math.trunc(Number(r.quantity || 0));
      if (!r.title.trim()) {
        onError(
          tr(
            `সারি #${i + 1}: প্রোডাক্টের নাম লিখুন।`,
            `Row #${i + 1}: Product name is required.`
          )
        );
        return;
      }
      if (!Number.isFinite(qty) || qty <= 0) {
        onError(
          tr(
            `সারি #${i + 1} (${r.title}): মোট জোড়া ০-এর বেশি হতে হবে।`,
            `Row #${i + 1} (${r.title}): Quantity must be greater than 0.`
          )
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const result = await apiFetch<{
        supplierName: string;
        memoNo?: string;
        itemCount: number;
        totalQty: number;
        totalCost: number;
        memo?: InvoiceMemo | null;
      }>('/api/admin/supplier-purchases/bulk', {
        method: 'POST',
        body: JSON.stringify({
          supplierId,
          supplierName: supplierName.trim(),
          paidAmount: paidAmount.trim() !== '' ? Number(paidAmount) : 0,
          paymentMethod,
          note: purchaseNote.trim(),
          items: activeRows.map((r) => ({
            existingProductId: r.existingProductId,
            title: r.title.trim(),
            category: r.category.trim() || 'Sneakers',
            gender: r.gender || 'MEN',
            color: r.color.trim() || 'Assorted',
            imageUrl: r.imageUrl || defaultImage,
            quantity: Math.trunc(Number(r.quantity || 0)),
            costPrice: Math.max(0, Math.trunc(Number(r.costPrice || 0))),
            retailPrice: Math.max(0, Math.trunc(Number(r.retailPrice || 0))),
            wholesalePrice: Math.max(0, Math.trunc(Number(r.wholesalePrice || 0))),
            minWholesaleQty: 6,
          })),
        }),
      });

      setPaidAmount('');
      setPurchaseNote('');
      setRows([
        createEmptyBulkRow(defaultImage),
        createEmptyBulkRow(defaultImage),
        createEmptyBulkRow(defaultImage),
      ]);

      onToast(
        tr(
          `${result.supplierName} থেকে ${result.itemCount}টি মডেল (${result.totalQty} জোড়া) ইনভেন্টরিতে যোগ হয়েছে${result.memoNo ? ` (মেমো: ${result.memoNo})` : ''}!`,
          `Added ${result.itemCount} models (${result.totalQty} pairs) from ${result.supplierName} to inventory${result.memoNo ? ` (Memo: ${result.memoNo})` : ''}!`
        )
      );
      await onSuccessRefresh();
      if (result.memo && onMemoGenerated) {
        onMemoGenerated(result.memo);
      }
    } catch (err: any) {
      onError(
        err?.message ||
          tr(
            'সাপ্লায়ার ক্রয় সংরক্ষণ করা যায়নি।',
            'Failed to save supplier bulk purchase.'
          )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
            {tr(
              'সাপ্লায়ার থেকে পণ্য ক্রয় (Bulk Purchase)',
              'Supplier Bulk Purchase'
            )}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
            {tr(
              'সাইজ ছাড়াই সরাসরি মোট জোড়া ও দাম দিয়ে ইনভেন্টরিতে যোগ করুন — সাথে সাথে ক্রয় মেমো তৈরি হবে। পরে শপ পেজ থেকে নির্দিষ্ট সাইজ সিলেক্ট করতে পারবেন।',
              'Add multiple models directly with total pairs & prices without sizes — generates a Purchase Memo instantly. Assign sizes later on Shop Page.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('supplier-table')}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-xl cursor-pointer whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5" />
            {tr('সাপ্লায়ার টেবিল', 'Supplier Table')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl cursor-pointer whitespace-nowrap"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            {tr('ইনভেন্টরি লিস্ট', 'Inventory List')}
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Top Supplier & Payment Strip */}
        <div className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Supplier Name Auto-suggest */}
            <div className="md:col-span-4 relative">
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                {tr('সাপ্লায়ারের নাম *', 'Supplier Name *')}
              </label>
              <div className="relative">
                <Truck className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={supplierName}
                  onFocus={() => setSupplierDropdownOpen(true)}
                  onBlur={() =>
                    setTimeout(() => setSupplierDropdownOpen(false), 160)
                  }
                  onChange={(e) => {
                    setSupplierName(e.target.value);
                    setSupplierId(null);
                    setSupplierDropdownOpen(true);
                  }}
                  placeholder={tr(
                    'সাপ্লায়ারের নাম লিখুন বা বাছুন...',
                    'Type or pick supplier name...'
                  )}
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                />
              </div>

              {supplierDropdownOpen &&
                (supplierSuggestions.length > 0 || supplierName.trim() !== '') && (
                  <div className="absolute z-30 mt-1 w-full bg-white border border-zinc-200 rounded-xl shadow-lg divide-y divide-zinc-100 max-h-56 overflow-y-auto">
                    {supplierSuggestions.map((sup) => (
                      <button
                        key={sup.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSupplierName(sup.name);
                          setSupplierId(sup.id);
                          setSupplierDropdownOpen(false);
                        }}
                        className="w-full px-4 py-2.5 text-left flex items-center justify-between hover:bg-[#EEF0FF]/60 cursor-pointer text-sm"
                      >
                        <div>
                          <span className="font-semibold text-zinc-900">
                            {sup.name}
                          </span>
                          {sup.companyName && (
                            <span className="text-xs text-zinc-500 ml-1.5">
                              ({sup.companyName})
                            </span>
                          )}
                        </div>
                        {sup.phone && (
                          <span className="text-xs font-mono text-zinc-500">
                            {sup.phone}
                          </span>
                        )}
                      </button>
                    ))}
                    {supplierName.trim() &&
                      !suppliersList.some(
                        (s) =>
                          s.name.toLowerCase() ===
                          supplierName.trim().toLowerCase()
                      ) && (
                        <div className="px-4 py-2 text-xs text-zinc-500 bg-zinc-50">
                          {tr(
                            'নতুন সাপ্লায়ার হিসেবে সেভ হবে:',
                            'Will save as new supplier:'
                          )}{' '}
                          <strong className="text-[#4F46E5]">
                            {supplierName.trim()}
                          </strong>
                        </div>
                      )}
                  </div>
                )}
            </div>

            {/* Previous Due Display */}
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                {tr('পূর্বের বকেয়া (৳)', 'Previous Due (৳)')}
              </label>
              <div
                className={`w-full min-h-[44px] px-3.5 py-2 flex items-center text-sm font-mono font-bold tabular-nums rounded-xl border ${
                  previousDue > 0
                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-500'
                }`}
              >
                {formatBDT(previousDue)}
              </div>
            </div>

            {/* Cash Paid */}
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                {tr('আজ নগদ পরিশোধ (৳)', 'Paid Now (৳)')}
              </label>
              <input
                type="number"
                min={0}
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                placeholder={tr('0 (বকেয়া)', '0 (Due)')}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono tabular-nums border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
              />
            </div>

            {/* Payment Method */}
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                {tr('মাধ্যম', 'Method')}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-200 rounded-xl bg-white focus:outline-none focus:border-[#4F46E5]"
              >
                <option value="CASH">{tr('নগদ (Cash)', 'Cash')}</option>
                <option value="BANK_TRANSFER">{tr('ব্যাংক', 'Bank')}</option>
                <option value="BKASH">bKash</option>
                <option value="NAGAD">Nagad</option>
              </select>
            </div>

            {/* Invoice / Note */}
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                {tr('চালান / নোট', 'Chalan / Note')}
              </label>
              <input
                type="text"
                value={purchaseNote}
                onChange={(e) => setPurchaseNote(e.target.value)}
                placeholder={tr('যেমন: চালান #১০৫', 'e.g. Chalan #105')}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
              />
            </div>
          </div>

          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-zinc-100">
            <div>
              <p className="text-[11px] text-zinc-500">
                {tr('মোট মডেল', 'Models')}
              </p>
              <p className="font-mono text-lg font-bold text-zinc-900 tabular-nums">
                {summary.validModels} {tr('টি', '')}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500">
                {tr('মোট জোড়া', 'Total Pairs')}
              </p>
              <p className="font-mono text-lg font-bold text-[#4F46E5] tabular-nums">
                {summary.totalPairs} {tr('জোড়া', 'pairs')}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500">
                {tr('বর্তমান ক্রয়মূল্য', 'Current Purchase')}
              </p>
              <p className="font-mono text-lg font-bold text-zinc-900 tabular-nums">
                {formatBDT(summary.totalCost)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500">
                {tr('পূর্বের বকেয়া', 'Previous Due')}
              </p>
              <p
                className={`font-mono text-lg font-bold tabular-nums ${
                  summary.previousDue > 0 ? 'text-amber-600' : 'text-zinc-500'
                }`}
              >
                {formatBDT(summary.previousDue)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500">
                {summary.previousDue > 0
                  ? tr('সর্বমোট বকেয়া (বকেয়াসহ)', 'Total Due (With Prev)')
                  : tr('এই চালানে বকেয়া', 'Balance Due')}
              </p>
              <p
                className={`font-mono text-lg font-bold tabular-nums ${
                  summary.dueAmount > 0 ? 'text-rose-600' : 'text-emerald-700'
                }`}
              >
                {formatBDT(summary.dueAmount)}
              </p>
            </div>
          </div>
        </div>

        {/* Multi-Product Rows Section */}
        <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-zinc-900">
                {tr(
                  'প্রোডাক্টের তালিকা (একসাথে একাধিক মডেল)',
                  'Products List (Multiple Models)'
                )}
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {tr(
                  'নতুন মডেলের নাম লিখুন অথবা পুরোনো মডেল সিলেক্ট করে স্টক বাড়ান।',
                  'Type a new model name or select an existing model to add stock.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => addRows(1)}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-xl cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {tr('আরও ১টি সারি', 'Add Row')}
              </button>
              <button
                type="button"
                onClick={() => addRows(5)}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl cursor-pointer whitespace-nowrap"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                {tr('+ ৫টি সারি', '+ 5 Rows')}
              </button>
            </div>
          </div>

          {/* Mobile Card Layout */}
          <div className="lg:hidden divide-y divide-zinc-200">
            {rows.map((row, idx) => {
              const qtyNum = Math.max(0, Math.trunc(Number(row.quantity || 0)));
              const costNum = Math.max(0, Math.trunc(Number(row.costPrice || 0)));
              const lineTotal = qtyNum * costNum;
              const q = row.title.trim().toLowerCase();
              const exactNameMatch =
                !row.existingProductId && q
                  ? products.find((p) => p.title.trim().toLowerCase() === q)
                  : undefined;
              const matchingProducts =
                activeProductSuggestRowId === row.rowId
                  ? products
                      .filter((p) =>
                        q ? p.title.toLowerCase().includes(q) : true
                      )
                      .slice(0, 6)
                  : [];

              return (
                <div key={row.rowId} className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-zinc-500">
                      #{idx + 1}{' '}
                      {row.existingProductId || exactNameMatch
                        ? tr('· আগের স্টকে যোগ হবে', '· Merges Into Stock')
                        : tr('· নতুন মডেল', '· New Model')}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeRow(row.rowId)}
                      title={tr('সারি মুছুন', 'Remove row')}
                      className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="relative">
                    <label className="block text-[11px] text-zinc-600 mb-1">
                      {tr('প্রোডাক্টের নাম *', 'Product Name *')}
                    </label>
                    <input
                      type="text"
                      value={row.title}
                      onFocus={() => setActiveProductSuggestRowId(row.rowId)}
                      onBlur={() =>
                        setTimeout(
                          () =>
                            setActiveProductSuggestRowId((cur) =>
                              cur === row.rowId ? null : cur
                            ),
                          150
                        )
                      }
                      onChange={(e) =>
                        updateRow(row.rowId, {
                          title: e.target.value,
                          existingProductId: null,
                        })
                      }
                      placeholder={tr(
                        'মডেলের নাম (যেমন: LM Classic Sneaker)...',
                        'Model name...'
                      )}
                      className="w-full min-h-[42px] px-3 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                    {exactNameMatch && (
                      <p className="text-[11px] text-emerald-700 font-medium mt-1">
                        {tr(
                          `একই নামের প্রোডাক্ট স্টকে আছে (${exactNameMatch.totalAvailable} জোড়া) — নতুন পরিমাণ আগের স্টকের সাথে যোগ হবে ও মেমো তৈরি হবে`,
                          `Same product exists (${exactNameMatch.totalAvailable} pairs) — new qty will merge & generate memo`
                        )}
                      </p>
                    )}
                    {matchingProducts.length > 0 && (
                      <div className="absolute z-20 mt-1 w-full bg-white border border-zinc-200 rounded-xl shadow-lg divide-y divide-zinc-100 max-h-44 overflow-y-auto">
                        {matchingProducts.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              selectExistingProductForRow(row.rowId, p);
                            }}
                            className="w-full px-3 py-2 text-left text-xs hover:bg-[#EEF0FF]/60 flex items-center justify-between cursor-pointer"
                          >
                            <span className="font-semibold text-zinc-900 truncate">
                              {p.title}
                            </span>
                            <span className="font-mono text-zinc-500 shrink-0 ml-2">
                              {tr('স্টক:', 'Stock:')} {p.totalAvailable}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] text-zinc-600 mb-1">
                        {tr('ক্যাটাগরি', 'Category')}
                      </label>
                      <select
                        value={row.category}
                        onChange={(e) =>
                          updateRow(row.rowId, { category: e.target.value })
                        }
                        className="w-full min-h-[40px] px-2.5 text-xs border border-zinc-200 rounded-xl bg-white"
                      >
                        {CATEGORY_OPTIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-zinc-600 mb-1">
                        {tr('ধরন', 'Gender')}
                      </label>
                      <select
                        value={row.gender}
                        onChange={(e) =>
                          updateRow(row.rowId, { gender: e.target.value })
                        }
                        className="w-full min-h-[40px] px-2.5 text-xs border border-zinc-200 rounded-xl bg-white"
                      >
                        <option value="MEN">MEN</option>
                        <option value="WOMEN">WOMEN</option>
                        <option value="KIDS">KIDS</option>
                        <option value="UNISEX">UNISEX</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-zinc-600 mb-1">
                        {tr('কালার', 'Color')}
                      </label>
                      <input
                        type="text"
                        value={row.color}
                        onChange={(e) =>
                          updateRow(row.rowId, { color: e.target.value })
                        }
                        className="w-full min-h-[40px] px-2.5 text-xs border border-zinc-200 rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#4F46E5] mb-1">
                        {tr('মোট জোড়া *', 'Qty (Pairs) *')}
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={row.quantity}
                        onChange={(e) =>
                          updateRow(row.rowId, { quantity: e.target.value })
                        }
                        placeholder="0"
                        className="w-full min-h-[42px] px-3 text-sm font-mono tabular-nums font-bold border border-zinc-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-zinc-600 mb-1">
                        {tr('কেনা দাম (৳)', 'Cost (৳)')}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={row.costPrice}
                        onChange={(e) =>
                          updateRow(row.rowId, { costPrice: e.target.value })
                        }
                        placeholder="0"
                        className="w-full min-h-[42px] px-3 text-sm font-mono tabular-nums border border-zinc-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-zinc-600 mb-1">
                        {tr('খুচরা দাম (৳)', 'Retail (৳)')}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={row.retailPrice}
                        onChange={(e) =>
                          updateRow(row.rowId, { retailPrice: e.target.value })
                        }
                        placeholder="0"
                        className="w-full min-h-[42px] px-3 text-sm font-mono tabular-nums border border-zinc-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-zinc-600 mb-1">
                        {tr('পাইকারি দাম (৳)', 'Wholesale (৳)')}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={row.wholesalePrice}
                        onChange={(e) =>
                          updateRow(row.rowId, {
                            wholesalePrice: e.target.value,
                          })
                        }
                        placeholder="0"
                        className="w-full min-h-[42px] px-3 text-sm font-mono tabular-nums border border-zinc-200 rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="min-w-0">
                      <label className="block text-[11px] text-zinc-600 mb-1">
                        {tr('ছবি', 'Photo')}
                      </label>
                      <select
                        value={row.imageUrl}
                        onChange={(e) =>
                          updateRow(row.rowId, { imageUrl: e.target.value })
                        }
                        className="w-full min-h-[42px] px-2.5 text-xs border border-zinc-200 rounded-xl bg-white"
                      >
                        {studioImagePresets.map((img) => (
                          <option key={img.url} value={img.url}>
                            {img.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="min-w-0">
                      <label className="block text-[11px] text-zinc-600 mb-1">
                        {tr('মোট (৳)', 'Total (৳)')}
                      </label>
                      <div className="w-full min-h-[42px] px-3 flex items-center font-mono text-sm font-bold text-zinc-900 bg-zinc-50 border border-zinc-200 rounded-xl tabular-nums truncate">
                        {formatBDT(lineTotal)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Spreadsheet Table */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                  <th className="py-3 px-3 font-medium w-10 text-center">#</th>
                  <th className="py-3 px-3 font-medium min-w-[230px]">
                    {tr('প্রোডাক্টের নাম *', 'Product Name *')}
                  </th>
                  <th className="py-3 px-2 font-medium w-32">
                    {tr('ক্যাটাগরি / ধরন', 'Cat. / Gender')}
                  </th>
                  <th className="py-3 px-2 font-medium w-28">
                    {tr('কালার / ছবি', 'Color / Img')}
                  </th>
                  <th className="py-3 px-2 font-medium w-28 text-right">
                    {tr('মোট জোড়া *', 'Qty (Pairs) *')}
                  </th>
                  <th className="py-3 px-2 font-medium w-28 text-right">
                    {tr('কেনা দাম (৳)', 'Cost (৳)')}
                  </th>
                  <th className="py-3 px-2 font-medium w-28 text-right">
                    {tr('খুচরা দাম (৳)', 'Retail (৳)')}
                  </th>
                  <th className="py-3 px-2 font-medium w-28 text-right">
                    {tr('পাইকারি দাম (৳)', 'Wholesale (৳)')}
                  </th>
                  <th className="py-3 px-3 font-medium w-28 text-right">
                    {tr('মোট কেনা (৳)', 'Line Total')}
                  </th>
                  <th className="py-3 px-2 font-medium w-12 text-center" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {rows.map((row, idx) => {
                  const qtyNum = Math.max(
                    0,
                    Math.trunc(Number(row.quantity || 0))
                  );
                  const costNum = Math.max(
                    0,
                    Math.trunc(Number(row.costPrice || 0))
                  );
                  const lineTotal = qtyNum * costNum;
                  const q = row.title.trim().toLowerCase();
                  const exactNameMatch =
                    !row.existingProductId && q
                      ? products.find((p) => p.title.trim().toLowerCase() === q)
                      : undefined;
                  const matchingProducts =
                    activeProductSuggestRowId === row.rowId
                      ? products
                          .filter((p) =>
                            q ? p.title.toLowerCase().includes(q) : true
                          )
                          .slice(0, 6)
                      : [];

                  return (
                    <tr key={row.rowId} className="align-top hover:bg-zinc-50/50">
                      <td className="py-3 px-3 text-center font-mono text-xs text-zinc-400 pt-5">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 relative">
                        <input
                          type="text"
                          value={row.title}
                          onFocus={() =>
                            setActiveProductSuggestRowId(row.rowId)
                          }
                          onBlur={() =>
                            setTimeout(
                              () =>
                                setActiveProductSuggestRowId((cur) =>
                                  cur === row.rowId ? null : cur
                                ),
                              150
                            )
                          }
                          onChange={(e) =>
                            updateRow(row.rowId, {
                              title: e.target.value,
                              existingProductId: null,
                            })
                          }
                          placeholder={tr(
                            'মডেলের নাম লিখুন বা বাছুন...',
                            'Type or pick model name...'
                          )}
                          className="w-full min-h-[38px] px-3 py-1.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                        {row.existingProductId ? (
                          <p className="text-[11px] text-[#4F46E5] mt-0.5">
                            {tr(
                              'বিদ্যমান মডেলের স্টকে যোগ হবে',
                              'Adding to existing model stock'
                            )}
                          </p>
                        ) : exactNameMatch ? (
                          <p className="text-[11px] text-emerald-700 font-medium mt-0.5">
                            {tr(
                              `স্টকে আছে (${exactNameMatch.totalAvailable} জোড়া) — পরিমাণ আগের স্টকে যোগ হবে ও মেমো তৈরি হবে`,
                              `In stock (${exactNameMatch.totalAvailable} pairs) — qty merges into stock & creates memo`
                            )}
                          </p>
                        ) : null}
                        {matchingProducts.length > 0 && (
                          <div className="absolute left-3 right-3 z-30 mt-1 bg-white border border-zinc-200 rounded-xl shadow-lg divide-y divide-zinc-100 max-h-48 overflow-y-auto">
                            {matchingProducts.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  selectExistingProductForRow(row.rowId, p);
                                }}
                                className="w-full px-3 py-2 text-left text-xs hover:bg-[#EEF0FF]/60 flex items-center justify-between cursor-pointer"
                              >
                                <span className="font-semibold text-zinc-900 truncate">
                                  {p.title}
                                </span>
                                <span className="font-mono text-zinc-500 shrink-0 ml-2">
                                  {tr('স্টক:', 'Stock:')} {p.totalAvailable}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-2 space-y-1.5">
                        <select
                          value={row.category}
                          onChange={(e) =>
                            updateRow(row.rowId, { category: e.target.value })
                          }
                          className="w-full px-2 py-1.5 text-xs border border-zinc-200 rounded-lg bg-white"
                        >
                          {CATEGORY_OPTIONS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <select
                          value={row.gender}
                          onChange={(e) =>
                            updateRow(row.rowId, { gender: e.target.value })
                          }
                          className="w-full px-2 py-1 text-[11px] border border-zinc-200 rounded-lg bg-white text-zinc-600"
                        >
                          <option value="MEN">MEN</option>
                          <option value="WOMEN">WOMEN</option>
                          <option value="KIDS">KIDS</option>
                          <option value="UNISEX">UNISEX</option>
                        </select>
                      </td>

                      <td className="py-2.5 px-2 space-y-1.5">
                        <input
                          type="text"
                          value={row.color}
                          onChange={(e) =>
                            updateRow(row.rowId, { color: e.target.value })
                          }
                          placeholder={tr('কালার', 'Color')}
                          className="w-full px-2 py-1.5 text-xs border border-zinc-200 rounded-lg"
                        />
                        <select
                          value={row.imageUrl}
                          onChange={(e) =>
                            updateRow(row.rowId, { imageUrl: e.target.value })
                          }
                          className="w-full px-2 py-1 text-[11px] border border-zinc-200 rounded-lg bg-white text-zinc-600"
                        >
                          {studioImagePresets.map((img) => (
                            <option key={img.url} value={img.url}>
                              {img.label}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min={1}
                          value={row.quantity}
                          onChange={(e) =>
                            updateRow(row.rowId, { quantity: e.target.value })
                          }
                          placeholder="0"
                          className="w-full min-h-[38px] px-2.5 py-1.5 text-sm font-mono font-bold text-right tabular-nums border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </td>

                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min={0}
                          value={row.costPrice}
                          onChange={(e) =>
                            updateRow(row.rowId, { costPrice: e.target.value })
                          }
                          placeholder="0"
                          className="w-full min-h-[38px] px-2.5 py-1.5 text-sm font-mono text-right tabular-nums border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </td>

                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min={0}
                          value={row.retailPrice}
                          onChange={(e) =>
                            updateRow(row.rowId, {
                              retailPrice: e.target.value,
                            })
                          }
                          placeholder="0"
                          className="w-full min-h-[38px] px-2.5 py-1.5 text-sm font-mono text-right tabular-nums border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </td>

                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min={0}
                          value={row.wholesalePrice}
                          onChange={(e) =>
                            updateRow(row.rowId, {
                              wholesalePrice: e.target.value,
                            })
                          }
                          placeholder="0"
                          className="w-full min-h-[38px] px-2.5 py-1.5 text-sm font-mono text-right tabular-nums border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono font-bold text-zinc-900 tabular-nums pt-5">
                        {formatBDT(lineTotal)}
                      </td>

                      <td className="py-2.5 px-2 text-center pt-3.5">
                        <button
                          type="button"
                          onClick={() => removeRow(row.rowId)}
                          title={tr('সারি মুছুন', 'Remove row')}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Footer Bar with Submit Button */}
          <div className="p-4 sm:p-5 bg-zinc-50 border-t border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-zinc-600">
              {tr(
                'সাবমিট করলে প্রতিটি প্রোডাক্ট সরাসরি ইনভেন্টরি, হোলসেল ও সাপ্লায়ার হিসাবে যুক্ত হবে এবং ক্রয় মেমো তৈরি হবে।',
                'Submitting adds each model to Inventory, Wholesale, and Supplier Ledger with an instant Purchase Memo.'
              )}
            </p>
            <button
              type="submit"
              disabled={submitting || summary.validModels === 0}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting
                ? tr('ইনভেন্টরিতে যোগ হচ্ছে...', 'Adding to Inventory...')
                : tr(
                    `সব পণ্য ইনভেন্টরিতে যোগ করুন (${summary.validModels} মডেল · ${summary.totalPairs} জোড়া)`,
                    `Add All to Inventory (${summary.validModels} models · ${summary.totalPairs} pairs)`
                  )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
