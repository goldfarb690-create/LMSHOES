import { Building2, CheckCircle2, Clock, Minus, PackageCheck, Plus, Search, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useShopSettings } from '../context/ShopSettingsContext';
import { apiFetch, formatBDT } from '../lib/api';
import type { Product } from '../types';
import { AuthPortal } from './AuthPortal';

interface WholesalePortalProps {
  products: Product[];
  onOrderSuccess: () => void;
  onBackToShop?: () => void;
}

export function WholesalePortal({
  products,
  onOrderSuccess,
  onBackToShop,
}: WholesalePortalProps) {
  const { profile, refreshProfile } = useAuth();
  const { tr } = usePreferences();
  const { shopSettings } = useShopSettings();
  const [companyName, setCompanyName] = useState('');
  const [tradeLicense, setTradeLicense] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [applyLoading, setApplyLoading] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  const [bulkQuantities, setBulkQuantities] = useState<Record<number, number>>({});
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [note, setNote] = useState('');
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderDone, setOrderDone] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.gender.toLowerCase().includes(q) ||
        p.variants.some(
          (v) =>
            v.color.toLowerCase().includes(q) ||
            v.sku.toLowerCase().includes(q)
        )
    );
  }, [products, searchQuery]);

  const canWholesaleOrder =
    profile?.role === 'ADMIN' ||
    (profile?.role === 'WHOLESALER' && profile?.wholesalerStatus === 'APPROVED');

  const summary = useMemo(() => {
    let totalPairs = 0;
    let subtotal = 0;
    const items: Array<{ productId: number; quantity: number }> = [];

    for (const p of products) {
      const qty = Math.max(0, Math.min(p.totalAvailable, bulkQuantities[p.id] || 0));
      if (qty > 0) {
        totalPairs += qty;
        subtotal += qty * p.minWholesalePrice;
        items.push({ productId: p.id, quantity: qty });
      }
    }

    return { totalPairs, subtotal, items };
  }, [products, bulkQuantities]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setApplyError(null);
    setApplyLoading(true);
    try {
      await apiFetch('/api/auth/wholesaler-apply', {
        method: 'POST',
        body: JSON.stringify({ companyName, tradeLicense, phone, address }),
      });
      await refreshProfile();
    } catch (err: any) {
      setApplyError(err?.message || tr('আবেদন সফল হয়নি', 'Application failed'));
    } finally {
      setApplyLoading(false);
    }
  };

  const setQty = (productId: number, max: number, next: number) => {
    const cleanNext = Number.isFinite(next) ? next : 0;
    const clamped = Math.max(0, Math.min(max, cleanNext));
    setBulkQuantities((prev) => ({
      ...prev,
      [productId]: clamped,
    }));
  };

  const handleWholesaleSubmit = async () => {
    setOrderError(null);
    setOrderSubmitting(true);
    try {
      const res = await apiFetch<{ order: { orderNumber: string } }>(
        '/api/orders/wholesale',
        {
          method: 'POST',
          body: JSON.stringify({
            paymentMethod,
            note,
            items: summary.items,
          }),
        }
      );
      setOrderDone(res.order.orderNumber);
      setBulkQuantities({});
      setNote('');
      onOrderSuccess();
    } catch (err: any) {
      setOrderError(
        err?.message || tr('হোলসেল অর্ডার পাঠানো যায়নি', 'Unable to submit wholesale order')
      );
    } finally {
      setOrderSubmitting(false);
    }
  };

  if (shopSettings.pageVisibility?.wholesalePortal === false) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center space-y-4">
          <Building2 className="w-10 h-10 text-zinc-400 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-zinc-900">
            {tr(
              'ওয়েবসাইট হোলসেল পেজ বর্তমানে বন্ধ আছে',
              'Website Wholesale Portal Currently Closed'
            )}
          </h1>
          <p className="text-sm text-zinc-600">
            {tr(
              'অ্যাডমিন সেটিংস থেকে ওয়েবসাইট হোলসেল অর্ডার পেজটি সাময়িকভাবে বন্ধ রাখা হয়েছে। খুচরা শপ থেকে নিয়মিত অর্ডার করতে পারেন।',
              'Online wholesale ordering is temporarily paused by the store admin. You can continue browsing retail footwear in our shop.'
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              if (onBackToShop) {
                onBackToShop();
              } else {
                window.location.href = '/';
              }
            }}
            className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-zinc-900 dark-brand-invert hover:bg-[#C8102E] rounded-xl transition-colors cursor-pointer"
          >
            {tr('শপে ফিরে যান', 'Return to Shop')}
          </button>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <AuthPortal
        titleOverride={tr(
          `${shopSettings.shopName} হোলসেল B2B পোর্টাল`,
          `${shopSettings.shopName} Wholesale B2B Portal`
        )}
        subtitleOverride={tr(
          'আপনার দোকান নিবন্ধন করতে বা পাইকারি মূল্যে বাল্ক অর্ডার করতে লগইন অথবা রেজিস্ট্রেশন করুন।',
          'Sign in or register to apply for wholesale partner access and place bulk footwear orders.'
        )}
      />
    );
  }

  if (!canWholesaleOrder) {
    if (profile.wholesalerStatus === 'PENDING') {
      return (
        <div className="max-w-2xl mx-auto px-4 py-16">
          <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center space-y-3">
            <Clock className="w-10 h-10 text-amber-600 mx-auto" />
            <h2 className="font-display text-2xl font-bold text-zinc-900">
              {tr('হোলসেল আবেদন যাচাই চলছে', 'Wholesaler Application Under Review')}
            </h2>
            <p className="text-sm text-zinc-600">
              {tr(
                `আপনার প্রতিষ্ঠানের প্রোফাইল (${profile.companyName}) ${shopSettings.shopName} অ্যাডমিনের অনুমোদনের অপেক্ষায় আছে। অনুমোদনের পর এখান থেকে বাল্ক অর্ডার করতে পারবেন।`,
                `Your business profile (${profile.companyName}) is awaiting verification from a ${shopSettings.shopName} Admin. Once approved, you can order bulk stock across all sizes here.`
              )}
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-zinc-200 p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#C8102E]">
              {tr('B2B পার্টনার নিবন্ধন', 'B2B Partner Onboarding')}
            </p>
            <h1 className="font-display text-2xl font-bold text-zinc-900 mt-1">
              {tr('হোলসেল স্টক অ্যাক্সেসের আবেদন', 'Apply for Wholesale Stock Access')}
            </h1>
            <p className="text-sm text-zinc-600 mt-1">
              {tr(
                'সরাসরি কারখানা মূল্যে বাল্ক অর্ডার এবং তাৎক্ষণিক ডিজিটাল ক্যাশ মেমো সুবিধা নিন। অ্যাডমিন অনুমোদন করলে হোলসেল পেজ ও অর্ডার সুবিধা চালু হবে।',
                'Unlock bulk multi-size ordering, factory wholesale rates, and instant downloadable cash memos once approved by Admin.'
              )}
            </p>
          </div>

          {profile.wholesalerStatus === 'REJECTED' && (
            <div className="p-3.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl">
              {tr(
                'আপনার পূর্ববর্তী হোলসেল আবেদনটি বাতিল হয়েছে। সঠিক তথ্য দিয়ে পুনরায় আবেদন করতে পারেন।',
                'Your previous wholesaler application was declined. You may update your details and re-apply below.'
              )}
            </div>
          )}

          {applyError && (
            <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {applyError}
            </div>
          )}

          <form onSubmit={handleApply} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {tr('দোকান / প্রতিষ্ঠানের নাম', 'Shop / Company Name')}
              </label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder={tr('যেমন: রহমান ফুটওয়্যার এম্পোরিয়াম', 'e.g., Rahman Footwear Emporium')}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  {tr('মোবাইল নম্বর', 'Phone Number')}
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  {tr('ট্রেড লাইসেন্স / NID (ঐচ্ছিক)', 'Trade License / NID (Optional)')}
                </label>
                <input
                  type="text"
                  value={tradeLicense}
                  onChange={(e) => setTradeLicense(e.target.value)}
                  placeholder="TL-2026-XXXX"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {tr('শোরুম / গুদামের ঠিকানা', 'Showroom / Warehouse Address')}
              </label>
              <textarea
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={tr('মার্কেটের নাম, দোকান নং, শহর', 'Market Name, Shop No, City')}
                className="w-full px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
              />
            </div>
            <button
              type="submit"
              disabled={applyLoading}
              className="w-full min-h-[48px] py-3 px-4 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#a50d25] rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
            >
              {applyLoading
                ? tr('আবেদন পাঠানো হচ্ছে...', 'Submitting Application...')
                : tr('হোলসেল আবেদন জমা দিন', 'Submit Wholesale Application')}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="w-[92%] sm:w-[85%] mx-auto py-6 sm:py-8 space-y-6 sm:space-y-8 pb-56 sm:pb-32">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-zinc-200 pb-5 sm:pb-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#C8102E]">
            {tr('অনুমোদিত B2B স্টকিস্ট ম্যাট্রিক্স', 'Verified B2B Stockist Matrix')}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 mt-1">
            {tr('হোলসেল বাল্ক অর্ডার শিট', 'Wholesale Bulk Order Sheet')}
          </h1>
          <p className="text-sm text-zinc-600 mt-1">
            {tr(
              'নিচে প্রতিটি জুতার মডেলের মোট স্টক ও পাইকারি দর অনুযায়ী অর্ডার পরিমাণ লিখুন। সর্বনিম্ন অর্ডার: মোট ৬ জোড়া।',
              'Enter bulk order quantities per shoe model below based on total stock and wholesale rate. Minimum order: 6 total pairs.'
            )}
          </p>
        </div>
        <div className="text-left md:text-right text-xs text-zinc-600">
          <p className="font-semibold text-zinc-900">
            {profile.companyName || profile.name}
          </p>
          <p>
            {tr('স্ট্যাটাস: অনুমোদিত পার্টনার', 'Status: Approved Partner')}
            {profile.discountPercent > 0 ? ` · ${profile.discountPercent}% ${tr('ছাড়', 'Tier')}` : ''}
          </p>
        </div>
      </div>

      {orderDone && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3 text-sm text-emerald-900">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
          <div>
            {tr('বাল্ক হোলসেল অর্ডার', 'Bulk wholesale order')}{' '}
            <strong className="font-mono">{orderDone}</strong>{' '}
            {tr('সফলভাবে জমা হয়েছে! "আমার অর্ডার" পেজে দেখুন।', 'submitted and stock reserved! View it anytime in')}{' '}
            <strong>{tr('আমার অর্ডার', 'My Orders')}</strong>.
          </div>
        </div>
      )}

      {orderError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          {orderError}
        </div>
      )}

      <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
        <div className="px-4 py-3 bg-zinc-50/70 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr(
                'জুতার নাম, ক্যাটাগরি, রং বা SKU খুঁজুন...',
                'Search shoe model, category, color, or SKU...'
              )}
              className="w-full min-h-[42px] sm:min-h-[38px] pl-10 pr-8 py-2 text-xs bg-white border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={tr('খোঁজ মুছুন', 'Clear search')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <span className="text-xs text-zinc-500">
            {tr('প্রদর্শিত মডেল:', 'Showing models:')}{' '}
            <strong className="font-mono text-zinc-900">{filteredProducts.length}</strong>
          </span>
        </div>

        {/* Mobile Product Cards */}
        <div className="md:hidden divide-y divide-zinc-100">
          {filteredProducts.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              {tr('খোঁজার সাথে কোনো পণ্য পাওয়া যায়নি।', 'No matching products found.')}
            </div>
          ) : (
            filteredProducts.map((product) => {
            const qty = bulkQuantities[product.id] || 0;
            const remaining = Math.max(0, product.totalAvailable - qty);
            const firstColor = product.variants[0]?.color || 'Assorted';
            return (
              <div key={product.id} className="p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <img
                    src={product.imageUrl}
                    alt={product.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-12 object-cover rounded-lg bg-zinc-200 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-base font-semibold text-zinc-900 truncate">
                      {product.title}
                    </h2>
                    <p className="text-xs text-zinc-500">
                      {product.gender} · {product.category} · {firstColor}
                    </p>
                    <p className="text-xs text-zinc-600 mt-0.5">
                      {tr('পাইকারি দর:', 'Wholesale:')}{' '}
                      <span className="font-mono font-semibold text-zinc-900">
                        {formatBDT(product.minWholesalePrice)}
                      </span>{' '}
                      <span className="line-through text-zinc-400">
                        {formatBDT(product.minRetailPrice)}
                      </span>{' '}
                      · {tr('স্টক:', 'Stock:')}{' '}
                      <span
                        className={`font-mono font-semibold ${
                          remaining <= 0 ? 'text-rose-600' : 'text-zinc-900'
                        }`}
                      >
                        {remaining}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={product.totalAvailable <= 0 || qty >= product.totalAvailable}
                      onClick={() =>
                        setQty(
                          product.id,
                          product.totalAvailable,
                          Math.min(product.totalAvailable, qty + 6)
                        )
                      }
                      className="min-h-[40px] px-3 py-1.5 text-xs font-medium bg-zinc-50 border border-zinc-200 hover:border-zinc-900 rounded-lg disabled:opacity-40 cursor-pointer"
                    >
                      +৬ {tr('জোড়া', 'pairs')}
                    </button>
                    {qty > 0 && (
                      <button
                        type="button"
                        onClick={() => setQty(product.id, product.totalAvailable, 0)}
                        className="min-h-[40px] px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
                      >
                        {tr('মুছুন', 'Clear')}
                      </button>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <div className="inline-flex items-center border border-zinc-200 rounded-xl bg-white overflow-hidden">
                      <button
                        type="button"
                        disabled={qty <= 0}
                        onClick={() =>
                          setQty(product.id, product.totalAvailable, Math.max(0, qty - 1))
                        }
                        aria-label={tr('পরিমাণ কমান', 'Decrease quantity')}
                        className="min-h-[40px] w-9 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={product.totalAvailable}
                        value={qty === 0 ? '' : qty}
                        placeholder="0"
                        onChange={(e) =>
                          setQty(
                            product.id,
                            product.totalAvailable,
                            parseInt(e.target.value || '0', 10)
                          )
                        }
                        className="w-14 min-h-[40px] px-1 py-1.5 text-center font-mono tabular-nums text-sm border-x border-zinc-200 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={qty >= product.totalAvailable}
                        onClick={() =>
                          setQty(
                            product.id,
                            product.totalAvailable,
                            Math.min(product.totalAvailable, qty + 1)
                          )
                        }
                        aria-label={tr('পরিমাণ বাড়ান', 'Increase quantity')}
                        className="min-h-[40px] w-9 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {qty > 0 && (
                      <span className="font-mono text-xs font-semibold text-[#C8102E] tabular-nums">
                        {formatBDT(qty * product.minWholesalePrice)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
          )}
        </div>

        {/* Desktop Unified Product Matrix (No Size Split) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/70 text-xs text-zinc-500">
                <th className="py-3 px-4 font-medium">{tr('পণ্য ও মডেল', 'Product & Model')}</th>
                <th className="py-3 px-4 font-medium">{tr('রং', 'Color')}</th>
                <th className="py-3 px-4 font-medium text-right">
                  {tr('পাইকারি দর', 'Wholesale Rate')}
                </th>
                <th className="py-3 px-4 font-medium text-right">
                  {tr('উপলব্ধ স্টক', 'Available Stock')}
                </th>
                <th className="py-3 px-4 font-medium text-right">
                  {tr('অর্ডার জোড়া', 'Order Pairs')}
                </th>
                <th className="py-3 px-4 font-medium text-right">
                  {tr('লাইন মোট', 'Line Total')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-xs text-zinc-500"
                  >
                    {tr('খোঁজার সাথে কোনো পণ্য পাওয়া যায়নি।', 'No matching products found.')}
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                const qty = bulkQuantities[product.id] || 0;
                const remaining = Math.max(0, product.totalAvailable - qty);
                const firstColor = product.variants[0]?.color || 'Assorted';
                return (
                  <tr key={product.id} className="hover:bg-zinc-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={product.imageUrl}
                          alt={product.title}
                          referrerPolicy="no-referrer"
                          className="w-12 h-9 object-cover rounded-lg bg-zinc-100 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-display font-semibold text-zinc-900 truncate">
                            {product.title}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {product.gender} · {product.category}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-600">{firstColor}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-zinc-900">
                      <span>{formatBDT(product.minWholesalePrice)}</span>
                      <span className="block text-[11px] line-through text-zinc-400">
                        {formatBDT(product.minRetailPrice)}
                      </span>
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                        remaining <= 0 ? 'text-rose-600' : 'text-zinc-700'
                      }`}
                    >
                      {remaining} {tr('জোড়া', 'pairs')}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={product.totalAvailable <= 0 || qty >= product.totalAvailable}
                          onClick={() =>
                            setQty(
                              product.id,
                              product.totalAvailable,
                              Math.min(product.totalAvailable, qty + 6)
                            )
                          }
                          className="h-8 px-2.5 text-[11px] font-medium bg-white border border-zinc-200 hover:border-zinc-900 rounded-lg disabled:opacity-40 cursor-pointer"
                        >
                          +৬
                        </button>
                        <div className="inline-flex items-center border border-zinc-200 rounded-lg bg-white overflow-hidden">
                          <button
                            type="button"
                            disabled={qty <= 0}
                            onClick={() =>
                              setQty(
                                product.id,
                                product.totalAvailable,
                                Math.max(0, qty - 1)
                              )
                            }
                            aria-label={tr('পরিমাণ কমান', 'Decrease quantity')}
                            className="h-8 w-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            max={product.totalAvailable}
                            value={qty === 0 ? '' : qty}
                            placeholder="0"
                            onChange={(e) =>
                              setQty(
                                product.id,
                                product.totalAvailable,
                                parseInt(e.target.value || '0', 10)
                              )
                            }
                            className="w-12 h-8 px-1 py-1 text-center font-mono tabular-nums text-xs border-x border-zinc-200 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={qty >= product.totalAvailable}
                            onClick={() =>
                              setQty(
                                product.id,
                                product.totalAvailable,
                                Math.min(product.totalAvailable, qty + 1)
                              )
                            }
                            aria-label={tr('পরিমাণ বাড়ান', 'Increase quantity')}
                            className="h-8 w-8 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {qty > 0 && (
                          <button
                            type="button"
                            onClick={() => setQty(product.id, product.totalAvailable, 0)}
                            className="text-xs text-zinc-400 hover:text-zinc-900 cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-zinc-900">
                      {qty > 0 ? formatBDT(qty * product.minWholesalePrice) : '—'}
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sticky Wholesale Order Summary Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-zinc-200 shadow-lg">
        <div className="w-[92%] sm:w-[85%] mx-auto py-3 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-4 sm:gap-6">
            <div>
              <p className="text-[11px] sm:text-xs text-zinc-500">
                {tr('মোট জোড়া', 'Total Pairs')}
              </p>
              <p className="font-mono text-base sm:text-lg font-bold tabular-nums text-zinc-900">
                {summary.totalPairs} {tr('জোড়া', 'pairs')}
              </p>
            </div>
            <div>
              <p className="text-[11px] sm:text-xs text-zinc-500">
                {tr('পাইকারি মোট', 'Wholesale Total')}
              </p>
              <p className="font-mono text-base sm:text-lg font-bold tabular-nums text-[#C8102E]">
                {formatBDT(summary.subtotal)}
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="min-h-[40px] flex-1 sm:flex-none px-3 py-1.5 text-xs font-medium border border-zinc-200 rounded-lg bg-white"
              >
                <option value="BANK_TRANSFER">{tr('ব্যাংক ট্রান্সফার', 'Bank Transfer')}</option>
                <option value="BKASH">{tr('বিকাশ মার্চেন্ট', 'bKash Merchant')}</option>
                <option value="CREDIT_DUE">{tr('বাকি / ক্রেডিট', 'Wholesale Credit')}</option>
                <option value="COD">{tr('ক্যাশ অন ডেলিভারি', 'Cash on Delivery')}</option>
              </select>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={tr('ট্রান্সপোর্ট নোট', 'Transport note')}
                className="min-h-[40px] flex-1 sm:w-44 px-3 py-1.5 text-xs border border-zinc-200 rounded-lg"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={orderSubmitting || summary.totalPairs < 6}
            onClick={handleWholesaleSubmit}
            className="w-full lg:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#a50d25] rounded-xl transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            <PackageCheck className="w-4 h-4" />
            {orderSubmitting
              ? tr('অর্ডার পাঠানো হচ্ছে...', 'Submitting Order...')
              : summary.totalPairs < 6
              ? tr(
                  `আরও ${6 - summary.totalPairs} জোড়া যোগ করুন (সর্বনিম্ন ৬)`,
                  `Add ${6 - summary.totalPairs} More Pairs (Min 6)`
                )
              : tr('বাল্ক হোলসেল অর্ডার করুন', 'Place Bulk Wholesale Order')}
          </button>
        </div>
      </div>
    </div>
  );
}
