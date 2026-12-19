import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Minus,
  Pencil,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { usePreferences } from '../context/PreferencesContext';
import { useShopSettings } from '../context/ShopSettingsContext';
import { formatBDT } from '../lib/api';
import { buildQuotationSnapshot, downloadQuotationPdf } from '../lib/memoPdf';
import type {
  DbUser,
  InvoiceMemo,
  Order,
  Product,
  SaleQuotation,
} from '../types';
import { InvoicePaperRenderer } from './InvoicePaperRenderer';

interface MakeQuotationSectionProps {
  products: Product[];
  approvedWholesalers: DbUser[];
  editingQuotation: SaleQuotation | null;
  apiFetch: <T>(path: string, opts?: RequestInit) => Promise<T>;
  onSaved: (saved: SaleQuotation, isEdit: boolean) => Promise<void>;
  onCancelEdit: () => void;
  onError: (msg: string | null) => void;
}

export function MakeQuotationSection({
  products,
  approvedWholesalers,
  editingQuotation,
  apiFetch,
  onSaved,
  onCancelEdit,
  onError,
}: MakeQuotationSectionProps) {
  const { tr } = usePreferences();

  const [saleType, setSaleType] = useState<'WHOLESALE' | 'RETAIL'>(() =>
    editingQuotation?.saleType === 'RETAIL' ? 'RETAIL' : 'WHOLESALE'
  );
  const [wholesalerId, setWholesalerId] = useState<number | ''>(
    () => editingQuotation?.wholesalerUserId ?? ''
  );
  const [customerName, setCustomerName] = useState(
    () => editingQuotation?.customerName || ''
  );
  const [customerPhone, setCustomerPhone] = useState(
    () => editingQuotation?.customerPhone || ''
  );
  const [shippingAddress, setShippingAddress] = useState(
    () => editingQuotation?.shippingAddress || ''
  );
  const [discountPct, setDiscountPct] = useState<number>(
    () => editingQuotation?.discountPercent ?? 0
  );
  const [lessEnabled, setLessEnabled] = useState<boolean>(
    () => (editingQuotation?.lessAmount ?? 0) > 0
  );
  const [lessAmount, setLessAmount] = useState<number>(
    () => editingQuotation?.lessAmount ?? 0
  );
  const [note, setNote] = useState(() => editingQuotation?.note || '');
  const [productSearch, setProductSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Sync form when editingQuotation changes
  const [lastSyncedEditId, setLastSyncedEditId] = useState<number | null>(
    editingQuotation?.id ?? null
  );

  const [cart, setCart] = useState<
    Array<{
      productId: number;
      title: string;
      sku: string;
      category: string;
      gender: string;
      retailPrice: number;
      wholesalePrice: number;
      baseAvailable: number;
      quantity: number;
    }>
  >(() => {
    if (!editingQuotation) return [];
    return editingQuotation.items.map((it) => {
      const p = products.find((prod) => prod.id === it.productId);
      return {
        productId: it.productId,
        title: p?.title || it.productTitle,
        sku: p?.variants[0]?.sku || it.sku,
        category: p?.category || '',
        gender: p?.gender || '',
        retailPrice: p?.minRetailPrice ?? it.unitPrice,
        wholesalePrice: p?.minWholesalePrice ?? it.unitPrice,
        baseAvailable: p?.totalAvailable ?? 0,
        quantity: it.quantity,
      };
    });
  });

  React.useEffect(() => {
    const nextId = editingQuotation?.id ?? null;
    if (nextId === lastSyncedEditId) return;
    setLastSyncedEditId(nextId);

    if (editingQuotation) {
      setSaleType(editingQuotation.saleType === 'RETAIL' ? 'RETAIL' : 'WHOLESALE');
      setWholesalerId(editingQuotation.wholesalerUserId ?? '');
      setCustomerName(editingQuotation.customerName || '');
      setCustomerPhone(editingQuotation.customerPhone || '');
      setShippingAddress(editingQuotation.shippingAddress || '');
      setDiscountPct(editingQuotation.discountPercent ?? 0);
      setLessEnabled((editingQuotation.lessAmount ?? 0) > 0);
      setLessAmount(editingQuotation.lessAmount ?? 0);
      setNote(editingQuotation.note || '');
      setCart(
        editingQuotation.items.map((it) => {
          const p = products.find((prod) => prod.id === it.productId);
          return {
            productId: it.productId,
            title: p?.title || it.productTitle,
            sku: p?.variants[0]?.sku || it.sku,
            category: p?.category || '',
            gender: p?.gender || '',
            retailPrice: p?.minRetailPrice ?? it.unitPrice,
            wholesalePrice: p?.minWholesalePrice ?? it.unitPrice,
            baseAvailable: p?.totalAvailable ?? 0,
            quantity: it.quantity,
          };
        })
      );
    } else {
      setSaleType('WHOLESALE');
      setWholesalerId('');
      setCustomerName('');
      setCustomerPhone('');
      setShippingAddress('');
      setDiscountPct(0);
      setLessEnabled(false);
      setLessAmount(0);
      setNote('');
      setCart([]);
    }
  }, [editingQuotation, lastSyncedEditId, products]);

  // Original booked quantity per product for the active quotation being edited
  const originalQtyByProduct = useMemo(() => {
    const map = new Map<number, number>();
    if (editingQuotation) {
      for (const it of editingQuotation.items) {
        map.set(it.productId, (map.get(it.productId) || 0) + it.quantity);
      }
    }
    return map;
  }, [editingQuotation]);

  const getMaxAllowedForProduct = (productId: number) => {
    const p = products.find((prod) => prod.id === productId);
    const liveAvail = p?.totalAvailable ?? 0;
    const prevBooked = originalQtyByProduct.get(productId) || 0;
    return liveAvail + prevBooked;
  };

  const searchResults = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.variants.some((v) => v.sku.toLowerCase().includes(q))
      )
      .slice(0, 10);
  }, [products, productSearch]);

  const handleSelectPartner = (val: string) => {
    if (!val) {
      setWholesalerId('');
      return;
    }
    const id = Number(val);
    setWholesalerId(id);
    const partner = approvedWholesalers.find((w) => w.id === id);
    if (partner) {
      setCustomerName(partner.companyName || partner.name || '');
      setCustomerPhone(partner.phone || '');
      setShippingAddress(partner.address || '');
      setDiscountPct(Math.max(0, Math.min(50, partner.discountPercent || 0)));
    }
  };

  const handleAddProduct = (p: Product) => {
    setProductSearch('');
    const maxAllowed = getMaxAllowedForProduct(p.id);
    if (maxAllowed <= 0) return;

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === p.id);
      if (existing) {
        return prev.map((item) =>
          item.productId === p.id
            ? { ...item, quantity: Math.min(maxAllowed, item.quantity + 1) }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: p.id,
          title: p.title,
          sku: p.variants[0]?.sku || '',
          category: p.category,
          gender: p.gender,
          retailPrice: p.minRetailPrice,
          wholesalePrice: p.minWholesalePrice,
          baseAvailable: p.totalAvailable,
          quantity: 1,
        },
      ];
    });
  };

  const getRate = (item: (typeof cart)[number]) =>
    saleType === 'RETAIL' ? item.retailPrice : item.wholesalePrice;

  const summary = useMemo(() => {
    const totalItems = cart.length;
    const totalPairs = cart.reduce((s, c) => s + c.quantity, 0);
    const subtotal = cart.reduce((s, c) => s + getRate(c) * c.quantity, 0);
    const cleanDiscountPct = Math.max(0, Math.min(50, discountPct));
    const discountAmount = Math.round((subtotal * cleanDiscountPct) / 100);
    const beforeLess = Math.max(0, subtotal - discountAmount);
    const cleanLess = lessEnabled
      ? Math.max(0, Math.min(beforeLess, Math.round(lessAmount || 0)))
      : 0;
    const total = Math.max(0, beforeLess - cleanLess);
    return {
      totalItems,
      totalPairs,
      subtotal,
      discountAmount,
      lessAmount: cleanLess,
      total,
    };
  }, [cart, saleType, discountPct, lessEnabled, lessAmount]);

  const handleSubmit = async () => {
    if (cart.length === 0 || submitting) return;
    if (!customerName.trim()) {
      onError(tr('ক্রেতা বা হোলসেলারের নাম লিখুন।', 'Please enter buyer or shop name.'));
      return;
    }
    onError(null);
    setSubmitting(true);
    try {
      const payload = {
        saleType,
        wholesalerUserId: wholesalerId || null,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        discountPercent: Math.max(0, Math.min(50, discountPct)),
        lessAmount: summary.lessAmount,
        note: note.trim(),
        items: cart.map((c) => ({
          productId: c.productId,
          quantity: c.quantity,
        })),
      };

      const isEdit = Boolean(editingQuotation);
      const saved = isEdit
        ? await apiFetch<SaleQuotation>(`/api/admin/quotations/${editingQuotation!.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiFetch<SaleQuotation>('/api/admin/quotations', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      if (!isEdit) {
        setWholesalerId('');
        setCustomerName('');
        setCustomerPhone('');
        setShippingAddress('');
        setDiscountPct(0);
        setLessEnabled(false);
        setLessAmount(0);
        setNote('');
        setCart([]);
      }
      await onSaved(saved, isEdit);
    } catch (err: any) {
      onError(err?.message || tr('কোটেশন সেভ করা যায়নি', 'Failed to save quotation'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
            {editingQuotation
              ? tr(
                  `কোটেশন এডিট (${editingQuotation.quotationNumber})`,
                  `Edit Quotation (${editingQuotation.quotationNumber})`
                )
              : tr('মেক কোটেশন', 'Make Quotation')}
          </h1>
        </div>
        {editingQuotation && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl cursor-pointer"
          >
            <X className="w-4 h-4" />
            {tr('এডিট বাতিল করুন', 'Cancel Edit')}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Buyer & Rate Info */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm sm:text-base font-bold text-zinc-900 truncate">
                  {tr('ক্রেতা / হোলসেলারের তথ্য', 'Buyer / Wholesaler Information')}
                </h2>
                <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-50 p-0.5 sm:p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSaleType('WHOLESALE')}
                    className={`px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                      saleType === 'WHOLESALE'
                        ? 'bg-[#4F46E5] text-white'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {tr('পাইকারি দর', 'Wholesale')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaleType('RETAIL')}
                    className={`px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                      saleType === 'RETAIL'
                        ? 'bg-[#4F46E5] text-white'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {tr('খুচরা দর', 'Retail')}
                  </button>
                </div>
              </div>

              <select
                value={wholesalerId}
                onChange={(e) => handleSelectPartner(e.target.value)}
                className="w-full sm:w-auto px-3 py-2 text-xs border border-zinc-200 rounded-xl bg-white focus:outline-none focus:border-[#4F46E5]"
              >
                <option value="">
                  {tr('-- হোলসেল পার্টনার বাছুন (ঐচ্ছিক) --', '-- Select Partner (Optional) --')}
                </option>
                {approvedWholesalers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.companyName || w.name} ({w.phone || w.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-zinc-600 mb-1">
                  {tr('ক্রেতা / কোম্পানির নাম *', 'Buyer / Company Name *')}
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={tr('নাম বা দোকানের নাম...', 'Enter buyer or shop name...')}
                  className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-600 mb-1">
                  {tr('মোবাইল নম্বর (ঐচ্ছিক)', 'Mobile Number (Optional)')}
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={tr('নম্বর লিখুন...', 'Enter phone number...')}
                  className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-600 mb-1">
                  {tr('ঠিকানা / মার্কেট (ঐচ্ছিক)', 'Address / Market (Optional)')}
                </label>
                <input
                  type="text"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder={tr('এলাকা বা মার্কেট...', 'Area or market...')}
                  className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                />
              </div>
            </div>
          </div>

          {/* Product Selector + Quotation Items */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-base font-bold text-zinc-900">
              {tr('কোটেশনের জন্য পণ্য নির্বাচন করুন', 'Select Products for Quotation')}
            </h2>

            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder={tr(
                  'পণ্যের নাম বা SKU লিখে খুঁজুন...',
                  'Search product name or SKU...'
                )}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
              />
              {searchResults.length > 0 && (
                <div className="absolute z-20 mt-1 w-full bg-white border border-zinc-200 rounded-xl shadow-lg divide-y divide-zinc-100 max-h-64 overflow-y-auto">
                  {searchResults.map((p) => {
                    const maxAllowed = getMaxAllowedForProduct(p.id);
                    const inCartQty =
                      cart.find((c) => c.productId === p.id)?.quantity || 0;
                    const remaining = Math.max(0, maxAllowed - inCartQty);
                    const unitRate =
                      saleType === 'RETAIL' ? p.minRetailPrice : p.minWholesalePrice;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={remaining <= 0}
                        onClick={() => handleAddProduct(p)}
                        className="w-full px-4 py-2.5 text-left flex items-center justify-between hover:bg-zinc-50 disabled:opacity-45 cursor-pointer text-sm"
                      >
                        <div>
                          <span className="font-medium text-zinc-900">{p.title}</span>
                          <span className="text-xs font-mono text-zinc-500 ml-2">
                            {p.category}
                            {p.variants[0]?.sku ? ` · ${p.variants[0].sku}` : ''}
                          </span>
                        </div>
                        <div className="text-right font-mono text-xs">
                          <span className="font-bold text-[#4F46E5]">
                            {formatBDT(unitRate)}
                          </span>
                          <span
                            className={`ml-2 ${
                              remaining <= 0 ? 'text-rose-600 font-semibold' : 'text-zinc-500'
                            }`}
                          >
                            ({tr('স্টক', 'Stock')}: {remaining})
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Mobile Items List */}
            <div className="md:hidden divide-y divide-zinc-100 border border-zinc-200 rounded-xl">
              {cart.length === 0 ? (
                <div className="py-8 text-center text-xs text-zinc-500">
                  {tr('কোটেশনে এখনও কোনো পণ্য যোগ করা হয়নি', 'No products added to quotation')}
                </div>
              ) : (
                cart.map((c) => {
                  const maxAllowed = getMaxAllowedForProduct(c.productId);
                  const rate = getRate(c);
                  return (
                    <div key={c.productId} className="p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-sm text-zinc-900 truncate">
                            {c.title}
                          </p>
                          <p className="text-xs font-mono text-zinc-500">
                            {c.sku} · {tr('বাকি স্টক', 'Avail')}:{' '}
                            {Math.max(0, maxAllowed - c.quantity)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev.filter((i) => i.productId !== c.productId)
                            )
                          }
                          aria-label="Remove item"
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-rose-600 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="inline-flex items-center border border-zinc-200 rounded-lg bg-white overflow-hidden">
                          <button
                            type="button"
                            disabled={c.quantity <= 1}
                            onClick={() =>
                              setCart((prev) =>
                                prev.map((it) =>
                                  it.productId === c.productId
                                    ? { ...it, quantity: Math.max(1, it.quantity - 1) }
                                    : it
                                )
                              )
                            }
                            className="min-h-[40px] w-9 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={maxAllowed}
                            value={c.quantity}
                            onChange={(e) => {
                              const val = Math.max(
                                1,
                                Math.min(maxAllowed, parseInt(e.target.value || '1', 10))
                              );
                              setCart((prev) =>
                                prev.map((it) =>
                                  it.productId === c.productId ? { ...it, quantity: val } : it
                                )
                              );
                            }}
                            className="w-12 min-h-[40px] px-1 py-1.5 text-center font-mono text-xs border-x border-zinc-200 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={c.quantity >= maxAllowed}
                            onClick={() =>
                              setCart((prev) =>
                                prev.map((it) =>
                                  it.productId === c.productId
                                    ? {
                                        ...it,
                                        quantity: Math.min(maxAllowed, it.quantity + 1),
                                      }
                                    : it
                                )
                              )
                            }
                            className="min-h-[40px] w-9 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <span className="text-xs text-zinc-500 block">
                            {formatBDT(rate)} × {c.quantity}
                          </span>
                          <span className="text-sm font-bold text-zinc-900">
                            {formatBDT(rate * c.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Items Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                    <th className="py-2.5 px-3 font-medium">{tr('পণ্য', 'Product')}</th>
                    <th className="py-2.5 px-3 font-medium text-right">
                      {tr('উপলব্ধ স্টক', 'Avail Stock')}
                    </th>
                    <th className="py-2.5 px-3 font-medium text-right">
                      {tr('বুক পরিমাণ', 'Quote Qty')}
                    </th>
                    <th className="py-2.5 px-3 font-medium text-right">
                      {saleType === 'RETAIL'
                        ? tr('খুচরা দর (৳)', 'Retail Rate (৳)')
                        : tr('পাইকারি দর (৳)', 'Wholesale Rate (৳)')}
                    </th>
                    <th className="py-2.5 px-3 font-medium text-right">
                      {tr('মোট (৳)', 'Total (৳)')}
                    </th>
                    <th className="py-2.5 px-3 font-medium text-right">
                      {tr('অ্যাকশন', 'Action')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {cart.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-zinc-500">
                        {tr('কোটেশনে এখনও কোনো পণ্য যোগ করা হয়নি', 'No products added to quotation')}
                      </td>
                    </tr>
                  ) : (
                    cart.map((c) => {
                      const maxAllowed = getMaxAllowedForProduct(c.productId);
                      const remaining = Math.max(0, maxAllowed - c.quantity);
                      const rate = getRate(c);
                      return (
                        <tr key={c.productId}>
                          <td className="py-2.5 px-3">
                            <p className="font-medium text-zinc-900">{c.title}</p>
                            <p className="text-xs font-mono text-zinc-500">
                              {c.sku}
                              {c.category ? ` · ${c.category}` : ''}
                            </p>
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                              remaining <= 0
                                ? 'text-rose-600 font-semibold'
                                : 'text-zinc-600'
                            }`}
                          >
                            {remaining}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="inline-flex items-center border border-zinc-200 rounded-lg bg-white overflow-hidden">
                              <button
                                type="button"
                                disabled={c.quantity <= 1}
                                onClick={() =>
                                  setCart((prev) =>
                                    prev.map((it) =>
                                      it.productId === c.productId
                                        ? { ...it, quantity: Math.max(1, it.quantity - 1) }
                                        : it
                                    )
                                  )
                                }
                                className="h-8 w-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                max={maxAllowed}
                                value={c.quantity}
                                onChange={(e) => {
                                  const val = Math.max(
                                    1,
                                    Math.min(maxAllowed, parseInt(e.target.value || '1', 10))
                                  );
                                  setCart((prev) =>
                                    prev.map((it) =>
                                      it.productId === c.productId
                                        ? { ...it, quantity: val }
                                        : it
                                    )
                                  );
                                }}
                                className="w-12 h-8 px-1 py-1 text-center font-mono text-xs border-x border-zinc-200 focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={c.quantity >= maxAllowed}
                                onClick={() =>
                                  setCart((prev) =>
                                    prev.map((it) =>
                                      it.productId === c.productId
                                        ? {
                                            ...it,
                                            quantity: Math.min(maxAllowed, it.quantity + 1),
                                          }
                                        : it
                                    )
                                  )
                                }
                                className="h-8 w-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                            {formatBDT(rate)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                            {formatBDT(rate * c.quantity)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setCart((prev) =>
                                  prev.filter((i) => i.productId !== c.productId)
                                )
                              }
                              className="p-1.5 text-zinc-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Quotation Summary Card */}
        <div className="lg:col-span-4 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-zinc-900">
            {tr('কোটেশন সারসংক্ষেপ', 'Quotation Summary')}
          </h2>

          <div className="space-y-3 text-sm pt-1">
            <div className="flex justify-between text-zinc-600">
              <span>{tr('মোট আইটেম:', 'Total Items:')}</span>
              <span className="font-mono tabular-nums font-semibold text-zinc-900">
                {summary.totalItems}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600">
              <span>{tr('মোট জোড়া (বুকড):', 'Total Pairs (Booked):')}</span>
              <span className="font-mono tabular-nums font-semibold text-zinc-900">
                {summary.totalPairs}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600">
              <span>{tr('সাবটোটাল:', 'Subtotal:')}</span>
              <span className="font-mono tabular-nums font-semibold text-zinc-900">
                {formatBDT(summary.subtotal)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-zinc-600">
              <div className="flex items-center gap-2">
                <span className="whitespace-nowrap">{tr('ডিসকাউন্ট (%):', 'Discount (%):')}</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={discountPct === 0 ? '' : discountPct}
                  placeholder="0"
                  onChange={(e) =>
                    setDiscountPct(Math.max(0, Math.min(50, Number(e.target.value || 0))))
                  }
                  className="w-20 px-2.5 py-1 text-right font-mono text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-[#4F46E5]"
                />
              </div>
              <span className="font-mono text-xs text-rose-600 tabular-nums shrink-0">
                - {formatBDT(summary.discountAmount)}
              </span>
            </div>

            <div className="space-y-2 pt-0.5">
              <label className="inline-flex items-center gap-2 text-zinc-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={lessEnabled}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setLessEnabled(checked);
                    if (!checked) setLessAmount(0);
                  }}
                  className="w-4 h-4 rounded border-zinc-300 text-[#4F46E5] focus:ring-[#4F46E5] cursor-pointer"
                />
                <span className="text-xs font-medium">
                  {tr('Less (রাউন্ড / অতিরিক্ত ছাড়)', 'Less (Round-off / Extra Discount)')}
                </span>
              </label>
              {lessEnabled && (
                <div className="flex items-center justify-between gap-2 pl-6">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-500 whitespace-nowrap">Less (৳):</span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, summary.subtotal - summary.discountAmount)}
                      value={lessAmount === 0 ? '' : lessAmount}
                      placeholder="0"
                      onChange={(e) => setLessAmount(Math.max(0, Number(e.target.value || 0)))}
                      className="w-20 px-2 py-1 text-right font-mono text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                  <span className="font-mono text-xs text-rose-600 tabular-nums shrink-0">
                    - {formatBDT(summary.lessAmount)}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs text-zinc-500 mb-1">
                {tr('কোটেশন নোট / শর্ত (ঐচ্ছিক)', 'Quotation Note / Terms (Optional)')}
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={tr('যেমন: ৭ দিনের মধ্যে কনফার্ম করতে হবে...', 'e.g., Valid for 7 days...')}
                className="w-full px-3 py-2 text-xs border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
              />
            </div>

            <div className="pt-3 border-t border-zinc-200 flex justify-between items-baseline">
              <span className="font-bold text-[#4F46E5] text-base">
                {tr('সর্বমোট মূল্য:', 'Quotation Total:')}
              </span>
              <span className="font-mono text-xl font-bold text-[#4F46E5] tabular-nums">
                {formatBDT(summary.total)}
              </span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 leading-relaxed">
            {tr(
              'কোটেশন তৈরি হলে নির্বাচিত পণ্যের পরিমাণ মূল স্টক থেকে মাইনাস হয়ে ইনভেন্টরি লিস্টের "কোটেশন স্টক"-এ জমা থাকবে।',
              'Creating this quotation reserves selected quantities in Quotation Stock and deducts them from sellable stock.'
            )}
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || submitting}
            onClick={handleSubmit}
            className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl disabled:opacity-40 cursor-pointer transition-colors"
          >
            {submitting
              ? tr('সংরক্ষণ হচ্ছে...', 'Saving...')
              : editingQuotation
              ? tr('কোটেশন আপডেট করুন', 'Update Quotation')
              : tr('কোটেশন তৈরি করুন', 'Create Quotation')}
          </button>
        </div>
      </div>
    </div>
  );
}

interface QuotationListSectionProps {
  quotations: SaleQuotation[];
  canDelete?: boolean;
  onNewQuotation: () => void;
  onEditQuotation: (q: SaleQuotation) => void;
  onOpenQuotation: (q: SaleQuotation, focusSaleConfirm?: boolean) => void;
  onDeleteQuotation: (q: SaleQuotation) => Promise<void>;
}

export function QuotationListSection({
  quotations,
  canDelete = true,
  onNewQuotation,
  onEditQuotation,
  onOpenQuotation,
  onDeleteQuotation,
}: QuotationListSectionProps) {
  const { tr } = usePreferences();
  const { shopSettings } = useShopSettings();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'CONVERTED'>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const stats = useMemo(() => {
    const active = quotations.filter((q) => q.status === 'ACTIVE');
    const converted = quotations.filter((q) => q.status === 'CONVERTED');
    const activePairs = active.reduce(
      (sum, q) => sum + q.items.reduce((s, i) => s + i.quantity, 0),
      0
    );
    const activeValue = active.reduce((sum, q) => sum + q.totalAmount, 0);
    return {
      total: quotations.length,
      activeCount: active.length,
      activePairs,
      activeValue,
      convertedCount: converted.length,
    };
  }, [quotations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotations.filter((row) => {
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.customerName.toLowerCase().includes(q) ||
        row.quotationNumber.toLowerCase().includes(q) ||
        row.customerPhone.toLowerCase().includes(q) ||
        row.items.some((it) => it.productTitle.toLowerCase().includes(q))
      );
    });
  }, [quotations, search, statusFilter]);

  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const isSearchExpanded = searchOpen || search.length > 0;

  const handleConfirmDelete = async (row: SaleQuotation) => {
    setDeletingId(row.id);
    try {
      await onDeleteQuotation(row);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2.5">
          <h1 className="font-display text-lg sm:text-2xl font-bold text-zinc-900 truncate">
            {tr('কোটেশন লিস্ট', 'Quotation List')}
          </h1>
          <button
            type="button"
            onClick={onNewQuotation}
            className="min-h-[36px] sm:min-h-[38px] inline-flex items-center justify-center gap-1 px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="sm:hidden">{tr('মেক কোটেশন', 'New')}</span>
            <span className="hidden sm:inline">{tr('নতুন কোটেশন তৈরি', 'New Quotation')}</span>
          </button>
        </div>
        <p className="text-xs sm:text-sm text-zinc-500">
          {tr(
            'ক্রেতার নামের উপর ক্লিক করলে পূর্ণ কোটেশন মেনু খুলবে — ডাউনলোড, এডিট বা বিক্রি নিশ্চিত করতে পারবেন।',
            'Click any buyer name to open the full quotation sheet to download PDF, edit items, or confirm the sale.'
          )}
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-4 text-center sm:text-left min-w-0">
          <p className="text-[10px] sm:text-xs text-zinc-500 truncate">
            {tr('অ্যাক্টিভ', 'Active')}
          </p>
          <p className="font-mono text-base sm:text-2xl font-bold text-[#4F46E5] tabular-nums mt-0.5 sm:mt-1">
            {stats.activeCount}
          </p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-4 text-center sm:text-left min-w-0">
          <p className="text-[10px] sm:text-xs text-zinc-500 truncate">
            {tr('বুকড স্টক', 'Booked Stock')}
          </p>
          <p className="font-mono text-base sm:text-2xl font-bold text-amber-600 tabular-nums mt-0.5 sm:mt-1 whitespace-nowrap">
            {stats.activePairs}{' '}
            <span className="text-[10px] sm:text-sm font-semibold">{tr('জোড়া', 'pairs')}</span>
          </p>
          <p className="hidden sm:block text-[11px] font-mono text-zinc-500 mt-0.5 tabular-nums">
            {tr('মোট মূল্য:', 'Value:')} {formatBDT(stats.activeValue)}
          </p>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl sm:rounded-2xl p-2.5 sm:p-4 text-center sm:text-left min-w-0">
          <p className="text-[10px] sm:text-xs text-zinc-500 truncate">
            {tr('বিক্রি সম্পন্ন', 'Converted')}
          </p>
          <p className="font-mono text-base sm:text-2xl font-bold text-emerald-700 tabular-nums mt-0.5 sm:mt-1">
            {stats.convertedCount}
          </p>
        </div>
      </div>

      {/* Filter & Expandable Search Bar (single row) */}
      <div className="relative flex items-center justify-between gap-2 min-h-[38px] pr-11">
        <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar">
          {(['ALL', 'ACTIVE', 'CONVERTED'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab
                  ? 'bg-[#4F46E5] text-white'
                  : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50'
              }`}
            >
              {tab === 'ALL'
                ? tr('সব', 'All')
                : tab === 'ACTIVE'
                ? tr('বুকড / অ্যাক্টিভ', 'Active')
                : tr('বিক্রি সম্পন্ন', 'Converted')}
            </button>
          ))}
        </div>

        <div
          className={`absolute right-0 top-1/2 -translate-y-1/2 z-20 flex items-center h-9 sm:h-[38px] overflow-hidden border transition-all duration-500 ease-out ${
            isSearchExpanded
              ? 'w-full sm:w-72 lg:w-80 rounded-xl bg-white border-[#4F46E5]/50 ring-2 ring-[#4F46E5]/15 shadow-xs'
              : 'w-9 rounded-full bg-zinc-50 hover:bg-[#EEF0FF] border-zinc-200 hover:border-[#4F46E5]/30'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              if (!isSearchExpanded) {
                setSearchOpen(true);
                setTimeout(() => searchInputRef.current?.focus(), 60);
              } else {
                searchInputRef.current?.focus();
              }
            }}
            title={tr('খুঁজুন', 'Search')}
            aria-label={tr('খুঁজুন', 'Search')}
            className={`w-9 h-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
              isSearchExpanded ? 'text-[#4F46E5]' : 'text-zinc-600 hover:text-[#4F46E5]'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr(
              'ক্রেতার নাম, ফোন বা কোটেশন নং খুঁজুন...',
              'Search buyer, phone, or quotation #...'
            )}
            tabIndex={isSearchExpanded ? 0 : -1}
            className={`flex-1 min-w-0 h-full bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 outline-none transition-opacity duration-300 ${
              isSearchExpanded ? 'opacity-100 pr-1' : 'opacity-0 pointer-events-none w-0 p-0'
            }`}
          />
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSearchOpen(false);
            }}
            tabIndex={isSearchExpanded ? 0 : -1}
            title={tr('বন্ধ করুন', 'Close')}
            aria-label={tr('বন্ধ করুন', 'Close')}
            className={`h-7 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 flex items-center justify-center shrink-0 cursor-pointer transition-all duration-300 ${
              isSearchExpanded
                ? 'w-7 mr-1.5 opacity-100'
                : 'w-0 mr-0 opacity-0 pointer-events-none overflow-hidden'
            }`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* List Container */}
      <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
        {/* Mobile Cards */}
        <div className="md:hidden divide-y divide-zinc-100">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              {tr('কোনো কোটেশন পাওয়া যায়নি', 'No quotations found')}
            </div>
          ) : (
            filtered.map((q) => {
              const totalPairs = q.items.reduce((s, i) => s + i.quantity, 0);
              const isActive = q.status === 'ACTIVE';
              return (
                <div key={q.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenQuotation(q, false)}
                        className="text-left font-bold text-sm text-[#4F46E5] hover:underline cursor-pointer"
                      >
                        {q.customerName}
                      </button>
                      <p className="text-xs font-mono text-zinc-500 mt-0.5">
                        {q.quotationNumber} ·{' '}
                        {new Date(q.createdAt).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}{' '}
                        ·{' '}
                        {new Date(q.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                        })}
                      </p>
                      {q.customerPhone && (
                        <p className="text-xs text-zinc-500">{q.customerPhone}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded-md ${
                          isActive
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {isActive
                          ? tr('বুকড (ACTIVE)', 'ACTIVE')
                          : tr('বিক্রি সম্পন্ন', 'SOLD')}
                      </span>
                      <p className="font-mono text-sm font-bold text-zinc-900 mt-1 tabular-nums">
                        {formatBDT(q.totalAmount)}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {totalPairs} {tr('জোড়া', 'pairs')}
                      </p>
                    </div>
                  </div>
                  {canDelete && confirmDeleteId === q.id ? (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        disabled={deletingId === q.id}
                        onClick={() => handleConfirmDelete(q)}
                        className="w-full min-h-[38px] px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
                      >
                        {deletingId === q.id
                          ? tr('মুছছে...', 'Deleting...')
                          : tr('নিশ্চিত মুছুন', 'Confirm')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="w-full min-h-[38px] px-3 py-1.5 text-xs font-semibold text-zinc-600 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                      >
                        {tr('না', 'Cancel')}
                      </button>
                    </div>
                  ) : isActive ? (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenQuotation(q, false)}
                        className="w-full min-h-[38px] px-3 py-1.5 text-xs font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-lg cursor-pointer inline-flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {tr('দেখুন', 'View')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditQuotation(q)}
                        className="w-full min-h-[38px] px-3 py-1.5 text-xs font-medium bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg cursor-pointer inline-flex items-center justify-center gap-1.5"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        {tr('এডিট', 'Edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenQuotation(q, true)}
                        className={`${
                          canDelete ? '' : 'col-span-2'
                        } w-full min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer inline-flex items-center justify-center gap-1.5`}
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        {tr('সেল করুন', 'Sale')}
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(q.id)}
                          className="w-full min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg cursor-pointer inline-flex items-center justify-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {tr('বাতিল', 'Delete')}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenQuotation(q, false)}
                        className="w-full min-h-[38px] px-3 py-1.5 text-xs font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-lg cursor-pointer inline-flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {tr('দেখুন', 'View')}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                <th className="py-3 px-4 font-medium">
                  {tr('তারিখ ও সময়', 'Date & Time')}
                </th>
                <th className="py-3 px-4 font-medium">
                  {tr('কোটেশন নং', 'Quotation #')}
                </th>
                <th className="py-3 px-4 font-medium">
                  {tr('ক্রেতা / হোলসেলার (ক্লিক করুন)', 'Buyer / Wholesaler (Click to Open)')}
                </th>
                <th className="py-3 px-4 font-medium">{tr('ধরন', 'Rate')}</th>
                <th className="py-3 px-4 font-medium text-right">
                  {tr('মোট জোড়া', 'Pairs')}
                </th>
                <th className="py-3 px-4 font-medium text-right">
                  {tr('মোট মূল্য', 'Total')}
                </th>
                <th className="py-3 px-4 font-medium">{tr('অবস্থা', 'Status')}</th>
                <th className="py-3 px-4 font-medium text-right">
                  {tr('অ্যাকশন', 'Actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-zinc-500">
                    {tr('কোনো কোটেশন পাওয়া যায়নি', 'No quotations found')}
                  </td>
                </tr>
              ) : (
                filtered.map((q) => {
                  const totalPairs = q.items.reduce((s, i) => s + i.quantity, 0);
                  const isActive = q.status === 'ACTIVE';
                  const isConfirmingDel = confirmDeleteId === q.id;
                  return (
                    <tr key={q.id} className="hover:bg-zinc-50">
                      <td className="py-3 px-4 text-xs text-zinc-700 whitespace-nowrap font-mono">
                        <span>
                          {new Date(q.createdAt).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                        <span className="block text-[11px] text-zinc-400">
                          {new Date(q.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true,
                          })}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-mono text-xs font-bold text-zinc-900">
                          {q.quotationNumber}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onOpenQuotation(q, false)}
                          className="text-left font-semibold text-[#4F46E5] hover:underline cursor-pointer"
                        >
                          {q.customerName}
                        </button>
                        <p className="text-xs text-zinc-500">
                          {q.customerPhone || '—'}
                          {q.items.length > 0 ? ` · ${q.items.length} ${tr('মডেল', 'models')}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-zinc-100 text-zinc-700">
                          {q.saleType === 'RETAIL'
                            ? tr('খুচরা', 'RETAIL')
                            : tr('পাইকারি', 'WHOLESALE')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                        {totalPairs}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-zinc-900">
                        {formatBDT(q.totalAmount)}
                      </td>
                      <td className="py-3 px-4">
                        {isActive ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-amber-100 text-amber-800">
                            {tr('বুকড (Active)', 'Booked · Active')}
                          </span>
                        ) : (
                          <div>
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-100 text-emerald-700">
                              {tr('বিক্রি সম্পন্ন', 'Converted')}
                            </span>
                            {q.convertedOrderNumber && (
                              <p className="text-[10px] font-mono text-zinc-500 mt-0.5">
                                {q.convertedOrderNumber}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canDelete && isConfirmingDel ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === q.id}
                              onClick={() => handleConfirmDelete(q)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
                            >
                              {deletingId === q.id
                                ? tr('মুছছে...', 'Deleting...')
                                : tr('নিশ্চিত মুছুন', 'Confirm')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 text-xs text-zinc-600 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                            >
                              {tr('না', 'No')}
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex flex-col items-end gap-1.5">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => onOpenQuotation(q, false)}
                                title={tr('পূর্ণ কোটেশন দেখুন', 'View Quotation')}
                                className="w-8 h-8 inline-flex items-center justify-center text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5" />
                              </button>
                              {isActive && (
                                <button
                                  type="button"
                                  onClick={() => onEditQuotation(q)}
                                  title={tr('কোটেশন এডিট করুন', 'Edit Quotation')}
                                  className="w-8 h-8 inline-flex items-center justify-center text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {isActive && canDelete && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(q.id)}
                                  title={tr('কোটেশন বাতিল / ডিলিট', 'Cancel & Delete')}
                                  className="w-8 h-8 inline-flex items-center justify-center text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            {isActive && (
                              <button
                                type="button"
                                onClick={() => onOpenQuotation(q, true)}
                                title={tr('বিক্রি নিশ্চিত করুন', 'Confirm Sale')}
                                className="w-full h-8 px-3 inline-flex items-center justify-center gap-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                              >
                                <ShoppingBag className="w-3.5 h-3.5" />
                                <span>{tr('সেল করুন', 'Sale')}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface QuotationDetailModalProps {
  quotation: SaleQuotation | null;
  focusSaleConfirm?: boolean;
  onClose: () => void;
  onEdit: (q: SaleQuotation) => void;
  apiFetch: <T>(path: string, opts?: RequestInit) => Promise<T>;
  onConverted: (res: {
    quotation: SaleQuotation;
    order: Order;
    memo: InvoiceMemo | null;
  }) => Promise<void>;
  onError: (msg: string | null) => void;
}

export function QuotationDetailModal({
  quotation,
  focusSaleConfirm = false,
  onClose,
  onEdit,
  apiFetch,
  onConverted,
  onError,
}: QuotationDetailModalProps) {
  const { tr } = usePreferences();
  const { shopSettings } = useShopSettings();

  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [paidAmount, setPaidAmount] = useState('');
  const [saleNote, setSaleNote] = useState('');
  const [showConfirmPanel, setShowConfirmPanel] = useState(focusSaleConfirm);
  const [converting, setConverting] = useState(false);

  React.useEffect(() => {
    if (quotation) {
      setShowConfirmPanel(focusSaleConfirm);
      setPaidAmount(String(quotation.totalAmount));
      setPaymentMethod('COD');
      setSaleNote('');
    }
  }, [quotation, focusSaleConfirm]);

  if (!quotation) return null;

  const snapshot = buildQuotationSnapshot(quotation, shopSettings);
  const isActive = quotation.status === 'ACTIVE';
  const parsedPaid =
    paidAmount.trim() === ''
      ? quotation.totalAmount
      : Math.max(0, Math.min(quotation.totalAmount, Math.round(Number(paidAmount) || 0)));
  const duePreview = Math.max(0, quotation.totalAmount - parsedPaid);

  const handleConfirmSale = async () => {
    if (!isActive || converting) return;
    onError(null);
    setConverting(true);
    try {
      const res = await apiFetch<{
        quotation: SaleQuotation;
        order: Order;
        memo: InvoiceMemo | null;
      }>(`/api/admin/quotations/${quotation.id}/convert-to-sale`, {
        method: 'POST',
        body: JSON.stringify({
          paymentMethod,
          paidAmount: parsedPaid,
          note: saleNote.trim(),
        }),
      });
      await onConverted(res);
    } catch (err: any) {
      onError(err?.message || tr('বিক্রি নিশ্চিত করা যায়নি', 'Failed to confirm sale'));
    } finally {
      setConverting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="memo-paper bg-white w-full max-w-3xl rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Top Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2 bg-zinc-50">
          <div>
            <p className="text-[11px] font-mono text-zinc-500">
              {tr('সেল কোটেশন (SALE QUOTATION)', 'SALE QUOTATION')}
            </p>
            <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900">
              {quotation.customerName} ·{' '}
              <span className="font-mono text-[#4F46E5]">{quotation.quotationNumber}</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-100 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              {tr('প্রিন্ট', 'Print')}
            </button>
            <button
              type="button"
              onClick={() => downloadQuotationPdf(quotation, shopSettings)}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {tr('মেনু / PDF ডাউনলোড', 'Download Quotation PDF')}
            </button>
            {isActive && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(quotation);
                  }}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {tr('এডিট', 'Edit')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowConfirmPanel((v) => !v)}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  {tr('Sale করুন', 'Sale')}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('বন্ধ করুন', 'Close')}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-500 hover:text-zinc-900 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quotation Document + Sale Confirmation Body */}
        <div className="p-3 sm:p-6 overflow-y-auto bg-zinc-50/40 space-y-5 flex-1">
          {quotation.status === 'CONVERTED' && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-800 text-sm font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {tr(
                    'এই কোটেশন অনুযায়ী বিক্রি সম্পন্ন হয়েছে।',
                    'Sale confirmed from this quotation.'
                  )}
                </span>
              </div>
              {quotation.convertedOrderNumber && (
                <span className="font-mono text-xs font-bold text-emerald-700 bg-white px-2.5 py-1 rounded-lg border border-emerald-200">
                  {quotation.convertedOrderNumber}
                </span>
              )}
            </div>
          )}

          {isActive && showConfirmPanel && (
            <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-emerald-950">
                    {tr(
                      'কোটেশন থেকে বিক্রি নিশ্চিত করুন (Confirm Sale)',
                      'Confirm Sale from Quotation'
                    )}
                  </h3>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    {tr(
                      'কনফার্ম করলে কোটেশন স্টক রিলিজ হয়ে মূল স্টক থেকে বিক্রি গণনা হবে ও ক্যাশ মেমো তৈরি হবে।',
                      'Confirming releases quotation stock, deducts physical stock, counts toward Sale Qty, and generates an official memo.'
                    )}
                  </p>
                </div>
                <span className="font-mono text-base font-bold text-emerald-800 tabular-nums shrink-0">
                  {formatBDT(quotation.totalAmount)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    {tr('পেমেন্ট মাধ্যম', 'Payment Method')}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-zinc-200 rounded-xl bg-white"
                  >
                    <option value="COD">{tr('নগদ ক্যাশ', 'Cash')}</option>
                    <option value="BKASH">bKash</option>
                    <option value="NAGAD">Nagad</option>
                    <option value="BANK_TRANSFER">{tr('কার্ড / ব্যাংক', 'Card / Bank')}</option>
                    <option value="CREDIT_DUE">{tr('বকেয়া (Due)', 'Credit Due')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    {tr('পরিশোধিত টাকা (৳)', 'Paid Amount (৳)')}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={quotation.totalAmount}
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-zinc-200 rounded-xl bg-white focus:outline-none focus:border-emerald-600"
                    />
                    <button
                      type="button"
                      onClick={() => setPaidAmount(String(quotation.totalAmount))}
                      className="px-2.5 py-2 text-[11px] font-semibold text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-100 rounded-xl cursor-pointer whitespace-nowrap"
                    >
                      {tr('পূর্ণ', 'Full')}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    {tr('বিক্রয় নোট (ঐচ্ছিক)', 'Sale Note (Optional)')}
                  </label>
                  <input
                    type="text"
                    value={saleNote}
                    onChange={(e) => setSaleNote(e.target.value)}
                    placeholder={tr('ডেলিভারি / ট্রান্সপোর্ট নোট...', 'Delivery note...')}
                    className="w-full px-3 py-2 text-xs border border-zinc-200 rounded-xl bg-white focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-emerald-200/70">
                <div className="text-xs font-mono">
                  <span className="text-zinc-600">{tr('বাকি (Due):', 'Due:')} </span>
                  <span className="font-bold text-orange-600 tabular-nums">
                    {formatBDT(duePreview)}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={converting}
                  onClick={handleConfirmSale}
                  className="px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {converting
                    ? tr('বিক্রি সম্পন্ন হচ্ছে...', 'Confirming Sale...')
                    : tr('বিক্রি নিশ্চিত করুন (Confirm Sale)', 'Confirm Sale')}
                </button>
              </div>
            </div>
          )}

          <InvoicePaperRenderer
            snapshot={snapshot}
            shopSettings={shopSettings}
            configOverride={{
              templateId: shopSettings.invoiceConfig?.templateId || 'classic-executive',
              accentColor: shopSettings.invoiceConfig?.accentColor || '#4F46E5',
              invoiceHeading: 'SALE QUOTATION',
              paperSize: shopSettings.invoiceConfig?.paperSize || 'A4',
              showLogo: shopSettings.invoiceConfig?.showLogo ?? true,
              showProprietor: shopSettings.invoiceConfig?.showProprietor ?? true,
              showTagline: shopSettings.invoiceConfig?.showTagline ?? true,
              showPaymentSummary: shopSettings.invoiceConfig?.showPaymentSummary ?? true,
              showSignature: shopSettings.invoiceConfig?.showSignature ?? true,
              signatureLabel:
                shopSettings.invoiceConfig?.signatureLabel || 'Authorized Signature',
              showFooterNote: shopSettings.invoiceConfig?.showFooterNote ?? true,
            }}
          />
        </div>
      </div>
    </div>
  );
}
