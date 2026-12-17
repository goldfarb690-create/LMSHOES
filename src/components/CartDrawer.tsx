import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useShopSettings } from '../context/ShopSettingsContext';
import { apiFetch, formatBDT } from '../lib/api';
import type { CartItem } from '../types';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
  onOrderSuccess: () => void;
  onOpenAuth?: (mode?: 'login' | 'register') => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderSuccess,
  onOpenAuth,
}: CartDrawerProps) {
  const { profile, signInWithGoogle } = useAuth();
  const { tr } = usePreferences();
  const { shopSettings } = useShopSettings();
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrderNumber, setConfirmedOrderNumber] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setCustomerName((prev) => prev || profile.name);
      setCustomerPhone((prev) => prev || profile.phone);
      setShippingAddress((prev) => prev || profile.address);
    }
  }, [profile]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const shippingFee = subtotal === 0 ? 0 : subtotal >= 5000 ? 0 : 120;
  const total = subtotal + shippingFee;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ order: { orderNumber: string } }>('/api/orders/retail', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          customerPhone,
          shippingAddress,
          paymentMethod,
          note,
          items: items.map((i) => ({
            variantId: i.variantId,
            productId: i.productId,
            size: i.size,
            quantity: i.quantity,
          })),
        }),
      });
      setConfirmedOrderNumber(res.order.orderNumber);
      onClearCart();
      onOrderSuccess();
    } catch (err: any) {
      setError(err?.message || tr('অর্ডার সম্পন্ন করা যায়নি', 'Unable to place order'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      <div className="bg-white w-full max-w-md h-full flex flex-col border-l border-zinc-200 shadow-2xl">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-zinc-900" />
            <h2 className="font-display text-lg font-semibold text-zinc-900">
              {tr('শপিং ব্যাগ', 'Shopping Bag')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrderNumber(null);
              onClose();
            }}
            aria-label={tr('ব্যাগ বন্ধ করুন', 'Close bag')}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-zinc-500 hover:text-zinc-900 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {confirmedOrderNumber ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 text-center space-y-3">
              <p className="text-xs font-mono text-emerald-700 font-semibold">
                {tr('অর্ডার নিশ্চিত হয়েছে', 'ORDER CONFIRMED')}
              </p>
              <h3 className="font-display text-xl font-bold text-zinc-900">
                {tr('অর্ডার', 'Order')} {confirmedOrderNumber} {tr('সম্পন্ন', 'Placed')}
              </h3>
              <p className="text-sm text-zinc-600">
                {tr(
                  'আপনার জন্য স্টক সংরক্ষণ করা হয়েছে। ডিসপ্যাচ সম্পন্ন হলে "আমার অর্ডার" পেজ থেকে অফিসিয়াল PDF ক্যাশ মেমো ডাউনলোড করতে পারবেন।',
                  'Stock has been reserved. Once completed by our dispatch team, your official cash memo PDF will be ready to download in My Orders.'
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrderNumber(null);
                  onClose();
                }}
                className="mt-2 min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-zinc-900 dark-brand-invert rounded-xl hover:bg-[#C8102E] cursor-pointer"
              >
                {tr('কেনাকাটা চালিয়ে যান', 'Continue Shopping')}
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <p className="text-base font-medium text-zinc-900">
                {tr('আপনার ব্যাগ খালি', 'Your bag is empty')}
              </p>
              <p className="text-sm text-zinc-500">
                {tr(
                  `${shopSettings.shopName} ক্যাটালগ থেকে পছন্দমতো জুতা ও সাইজ নির্বাচন করুন।`,
                  `Select a pair and size from the ${shopSettings.shopName} catalog to add to your bag.`
                )}
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {items.map((item) => {
                  const itemKey = item.cartKey || `${item.variantId}::${item.size}`;
                  return (
                    <div
                      key={itemKey}
                      className="flex gap-3.5 sm:gap-4 pb-4 border-b border-zinc-100"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.productTitle}
                        referrerPolicy="no-referrer"
                        className="w-20 h-16 object-cover rounded-lg bg-zinc-100 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-zinc-900 truncate">
                          {item.productTitle}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {tr('সাইজ', 'Size')} {item.size} · {item.color} ·{' '}
                          <span className="font-mono">
                            {tr('বাকি স্টক:', 'Stock left:')}{' '}
                            {Math.max(0, item.maxAvailable - item.quantity)}
                          </span>
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-zinc-200 rounded-lg">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(itemKey, -1)}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-600 hover:text-zinc-900 cursor-pointer"
                              aria-label={tr('পরিমাণ কমান', 'Decrease quantity')}
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-mono tabular-nums font-semibold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(itemKey, 1)}
                              disabled={item.quantity >= item.maxAvailable}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-600 hover:text-zinc-900 disabled:opacity-40 cursor-pointer"
                              aria-label={tr('পরিমাণ বাড়ান', 'Increase quantity')}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-sm font-mono tabular-nums font-semibold text-zinc-900">
                              {formatBDT(item.unitPrice * item.quantity)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(itemKey)}
                              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-[#C8102E] cursor-pointer"
                              aria-label={tr('আইটেম মুছুন', 'Remove item')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="bg-zinc-50 p-4 rounded-xl border border-zinc-200 space-y-2 text-sm">
                <div className="flex justify-between text-zinc-600">
                  <span>{tr('সাবটোটাল', 'Subtotal')}</span>
                  <span className="font-mono tabular-nums">{formatBDT(subtotal)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>{tr('ডেলিভারি (৳ ৫,০০০+ এ ফ্রি)', 'Delivery (Free over ৳ 5,000)')}</span>
                  <span className="font-mono tabular-nums">
                    {shippingFee === 0 ? tr('ফ্রি', 'FREE') : formatBDT(shippingFee)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-zinc-200 font-bold text-zinc-900">
                  <span>{tr('সর্বমোট পরিশোধযোগ্য', 'Total Payable')}</span>
                  <span className="font-mono tabular-nums text-[#C8102E]">
                    {formatBDT(total)}
                  </span>
                </div>
              </div>

              {!profile ? (
                <div className="p-5 bg-zinc-50 border border-zinc-200 rounded-xl space-y-3">
                  <p className="text-sm font-medium text-zinc-900">
                    {tr('অর্ডার করতে সাইন ইন করুন', 'Sign in to place your order')}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {tr(
                      'ইমেইল ও পাসওয়ার্ড দিয়ে লগইন/রেজিস্ট্রেশন করুন অথবা Google দিয়ে এগিয়ে যান।',
                      'Sign in or register with email & password, or continue directly with Google.'
                    )}
                  </p>
                  <div className="space-y-2">
                    {onOpenAuth && (
                      <button
                        type="button"
                        onClick={() => onOpenAuth('login')}
                        className="w-full min-h-[44px] py-2.5 px-4 text-sm font-semibold text-white bg-zinc-900 dark-brand-invert hover:bg-[#C8102E] rounded-xl cursor-pointer transition-colors"
                      >
                        {tr('লগইন / রেজিস্ট্রেশন করুন', 'Login / Register')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={signInWithGoogle}
                      className="w-full min-h-[44px] py-2.5 px-4 text-sm font-medium text-zinc-900 bg-white hover:bg-zinc-100 border border-zinc-300 rounded-xl cursor-pointer transition-colors"
                    >
                      {tr('Google দিয়ে এগিয়ে যান', 'Continue with Google')}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleCheckout} className="space-y-3">
                  <h3 className="text-sm font-semibold text-zinc-900">
                    {tr('ডেলিভারি তথ্য', 'Delivery Details')}
                  </h3>
                  {error && (
                    <div className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                      {error}
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 mb-1">
                      {tr('সম্পূর্ণ নাম', 'Full Name')}
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 mb-1">
                      {tr('মোবাইল নম্বর', 'Phone Number')}
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="017XXXXXXXX"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 mb-1">
                      {tr('ডেলিভারি ঠিকানা', 'Shipping Address')}
                    </label>
                    <textarea
                      required
                      rows={2}
                      placeholder={tr('বাসা, রোড, এলাকা, শহর', 'House, Road, Area, City')}
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1">
                        {tr('পেমেন্ট মাধ্যম', 'Payment Method')}
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-200 rounded-xl bg-white focus:outline-none focus:border-zinc-900"
                      >
                        <option value="COD">{tr('ক্যাশ অন ডেলিভারি', 'Cash on Delivery')}</option>
                        <option value="BKASH">bKash</option>
                        <option value="NAGAD">Nagad</option>
                        <option value="BANK_TRANSFER">{tr('ব্যাংক ট্রান্সফার', 'Bank Transfer')}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-600 mb-1">
                        {tr('নোট (ঐচ্ছিক)', 'Note (Optional)')}
                      </label>
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={tr('ডেলিভারি নোট', 'Delivery note')}
                        className="w-full min-h-[44px] px-3 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[48px] py-3 px-4 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#a50d25] rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {submitting
                      ? tr('অর্ডার পাঠানো হচ্ছে...', 'Placing Order...')
                      : `${tr('অর্ডার নিশ্চিত করুন', 'Confirm Order')} · ${formatBDT(total)}`}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
