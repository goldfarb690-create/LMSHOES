import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Languages,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Receipt,
  Shield,
  ShoppingBag,
  Store,
  User,
  Wallet,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useShopSettings } from '../context/ShopSettingsContext';
import { apiFetch, formatBDT } from '../lib/api';
import type { Order } from '../types';
import { AuthPortal, type AuthPortalMode } from './AuthPortal';
import type { ActiveView } from './Navbar';
import { PasswordSecurityCard } from './PasswordSecurityCard';

interface AccountViewProps {
  onNavigate: (view: ActiveView) => void;
  initialAuthMode?: AuthPortalMode;
  onAuthModeChange?: (mode: AuthPortalMode) => void;
}

export function AccountView({
  onNavigate,
  initialAuthMode = 'login',
  onAuthModeChange,
}: AccountViewProps) {
  const {
    firebaseUser,
    profile,
    loading,
    logout,
    refreshProfile,
  } = useAuth();
  const { lang, setLang, tr } = usePreferences();
  const { shopSettings } = useShopSettings();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [wsFormOpen, setWsFormOpen] = useState(false);
  const [wsCompanyName, setWsCompanyName] = useState('');
  const [wsPhone, setWsPhone] = useState('');
  const [wsTradeLicense, setWsTradeLicense] = useState('');
  const [wsAddress, setWsAddress] = useState('');
  const [wsSubmitting, setWsSubmitting] = useState(false);
  const [wsApplyMsg, setWsApplyMsg] = useState<string | null>(null);
  const [wsApplyErr, setWsApplyErr] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setPhone(profile.phone);
      setAddress(profile.address);
      setWsCompanyName((prev) => prev || profile.companyName || '');
      setWsPhone((prev) => prev || profile.phone || '');
      setWsTradeLicense((prev) => prev || profile.tradeLicense || '');
      setWsAddress((prev) => prev || profile.address || '');
      setOrdersLoading(true);
      apiFetch<Order[]>('/api/orders/my')
        .then(setOrders)
        .catch(() => {})
        .finally(() => setOrdersLoading(false));
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setSaveErr(null);
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name, phone, address }),
      });
      await refreshProfile();
      setSavedMsg(
        tr(
          'আপনার প্রোফাইল তথ্য সফলভাবে সেভ করা হয়েছে।',
          'Your profile details have been saved.'
        )
      );
    } catch (err: any) {
      setSaveErr(err?.message || tr('প্রোফাইল সেভ করা যায়নি', 'Failed to save profile'));
    } finally {
      setSaving(false);
    }
  };

  const handleWholesaleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setWsApplyErr(null);
    setWsApplyMsg(null);
    setWsSubmitting(true);
    try {
      await apiFetch('/api/auth/wholesaler-apply', {
        method: 'POST',
        body: JSON.stringify({
          companyName: wsCompanyName,
          phone: wsPhone,
          tradeLicense: wsTradeLicense,
          address: wsAddress,
        }),
      });
      await refreshProfile();
      setWsFormOpen(false);
      setWsApplyMsg(
        tr(
          'আপনার হোলসেল আবেদন জমা হয়েছে! অ্যাডমিন যাচাই করে অনুমোদন দিলে আপনি হোলসেল পেজ ব্যবহার করতে পারবেন।',
          'Your wholesale application has been submitted! Once approved by Admin, you will get access to the Wholesale page.'
        )
      );
    } catch (err: any) {
      setWsApplyErr(
        err?.message || tr('হোলসেল আবেদন জমা দেওয়া যায়নি', 'Failed to submit application')
      );
    } finally {
      setWsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="w-[92%] sm:w-[88%] max-w-6xl mx-auto py-10 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-5">
            <div className="h-64 bg-white border border-zinc-200 rounded-2xl animate-pulse" />
            <div className="h-60 bg-white border border-zinc-200 rounded-2xl animate-pulse" />
          </div>
          <div className="lg:col-span-8 space-y-5">
            <div className="h-56 bg-white border border-zinc-200 rounded-2xl animate-pulse" />
            <div className="h-64 bg-white border border-zinc-200 rounded-2xl animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <AuthPortal
        initialMode={initialAuthMode}
        onModeChange={onAuthModeChange}
      />
    );
  }

  const initials = (profile.name || profile.email || 'LM')
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const activeOrders = orders.filter((o) => o.status !== 'CANCELLED');
  const totalBilled = activeOrders.reduce(
    (s, o) => s + Math.max(0, (o.totalAmount || 0) - (o.refundedAmount || 0)),
    0
  );
  const totalPaid = activeOrders.reduce((s, o) => s + (o.paidAmount || 0), 0);
  const totalDue = activeOrders.reduce((s, o) => s + Math.max(0, o.dueAmount || 0), 0);
  const memosCount = orders.filter((o) => o.memo !== null).length;

  const sortedOrders = [...orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const visibleOrders = sortedOrders.slice(0, 6);

  const formatOrderDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return iso;
    }
  };

  const getOrderStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return {
          label: tr('সম্পন্ন', 'Completed'),
          cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        };
      case 'CONFIRMED':
        return {
          label: tr('নিশ্চিত', 'Confirmed'),
          cls: 'bg-sky-50 text-sky-700 border-sky-200',
        };
      case 'SHIPPED':
        return {
          label: tr('পাঠানো হয়েছে', 'Shipped'),
          cls: 'bg-indigo-50 text-[#4F46E5] border-indigo-200',
        };
      case 'PARTIAL_RETURN':
      case 'RETURNED':
        return {
          label: tr('রিটার্ন', 'Returned'),
          cls: 'bg-amber-50 text-amber-800 border-amber-200',
        };
      case 'CANCELLED':
        return {
          label: tr('বাতিল', 'Cancelled'),
          cls: 'bg-rose-50 text-rose-700 border-rose-200',
        };
      default:
        return {
          label: tr('অপেক্ষমাণ', 'Pending'),
          cls: 'bg-amber-50 text-amber-800 border-amber-200',
        };
    }
  };

  const isDashboardUser =
    profile.role === 'ADMIN' ||
    profile.role === 'STORE_MANAGER' ||
    profile.role === 'SALESMAN';

  const roleSubtitle =
    profile.role === 'ADMIN'
      ? tr('অ্যাডমিন', 'Admin')
      : profile.role === 'STORE_MANAGER'
      ? tr('স্টোর ম্যানেজার', 'Store Manager')
      : profile.role === 'SALESMAN'
      ? tr('সেলসম্যান', 'Salesman')
      : profile.wholesalerStatus === 'APPROVED'
      ? tr('অনুমোদিত হোলসেল পার্টনার', 'Approved Wholesale Partner')
      : profile.wholesalerStatus === 'PENDING'
      ? tr('হোলসেল আবেদন যাচাই চলছে', 'Wholesale Review Pending')
      : tr('খুচরা ক্রেতা', 'Retail Member');

  return (
    <div className="w-[92%] sm:w-[88%] max-w-6xl mx-auto py-6 sm:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Deep Navy Identity Card, Order & Due Summary, Wholesale B2B, Language */}
        <div className="lg:col-span-4 space-y-5">
          {/* Deep Navy-Indigo Hero Card */}
          <section className="relative bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#312E81] border border-indigo-950/60 text-white rounded-2xl p-6 text-center space-y-4 shadow-sm overflow-hidden">
            <div className="flex flex-col items-center">
              {firebaseUser?.photoURL ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={profile.name}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-full object-cover border-2 border-white/25 shadow-md"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-[#4F46E5] border-2 border-white/25 text-white font-display text-2xl font-bold flex items-center justify-center shadow-md">
                  {initials}
                </div>
              )}

              <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
                {profile.role} · {roleSubtitle}
              </p>
              <h1 className="mt-1 font-display text-xl font-bold text-white truncate max-w-full">
                {profile.name}
              </h1>
              <p className="mt-0.5 text-xs text-indigo-200/90 flex items-center justify-center gap-1.5 truncate max-w-full">
                <Mail className="w-3.5 h-3.5 shrink-0 text-indigo-300" />
                <span className="truncate">{profile.email}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              {isDashboardUser ? (
                <a
                  href="/admin/dashboard"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('admin');
                  }}
                  className="min-h-[40px] px-3 py-2 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/20 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tr('ড্যাশবোর্ড প্যানেল', 'Dashboard Panel')}</span>
                </a>
              ) : (
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('shop');
                  }}
                  className="min-h-[40px] px-3 py-2 text-xs font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/20 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Store className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tr('স্টোরফ্রন্ট দেখুন', 'Visit Shop')}</span>
                </a>
              )}

              <button
                type="button"
                onClick={logout}
                className="min-h-[40px] px-3 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-rose-500/80 border border-white/20 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>{tr('সাইন আউট', 'Sign Out')}</span>
              </button>
            </div>
          </section>

          {/* Financial & Orders Summary Card (Total Orders, Billed, Paid, Due, Memos) */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-zinc-900">
                {tr('হিসাব ও বকেয়া সারসংক্ষেপ', 'Account & Due Summary')}
              </h2>
              <span className="text-[11px] font-medium text-[#4F46E5] bg-[#EEF0FF] px-2.5 py-0.5 rounded-lg">
                {shopSettings.shopName || 'LM SHOES'}
              </span>
            </div>

            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-medium text-zinc-700 truncate">
                    {tr('মোট অর্ডার', 'Total Orders')}
                  </span>
                </div>
                <span className="font-mono text-base font-bold text-zinc-900 tabular-nums">
                  {orders.length}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                    <Receipt className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-medium text-zinc-700 truncate">
                    {tr('মোট বিল', 'Total Billed')}
                  </span>
                </div>
                <span className="font-mono text-sm font-bold text-zinc-900 tabular-nums">
                  {formatBDT(totalBilled)}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-medium text-zinc-700 truncate">
                    {tr('মোট পরিশোধ', 'Total Paid')}
                  </span>
                </div>
                <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                  {formatBDT(totalPaid)}
                </span>
              </div>

              <div
                className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                  totalDue > 0
                    ? 'bg-rose-50/70 border-rose-200'
                    : 'bg-emerald-50/50 border-emerald-200'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      totalDue > 0
                        ? 'bg-rose-100 text-rose-600'
                        : 'bg-emerald-100 text-emerald-600'
                    }`}
                  >
                    <Wallet className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-semibold text-zinc-800 truncate">
                    {tr('মোট বকেয়া', 'Total Due')}
                  </span>
                </div>
                <span
                  className={`font-mono text-base font-bold tabular-nums ${
                    totalDue > 0 ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {formatBDT(totalDue)}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-medium text-zinc-700 truncate">
                    {tr('প্রস্তুত মেমো', 'Memos Ready')}
                  </span>
                </div>
                <span className="font-mono text-base font-bold text-zinc-900 tabular-nums">
                  {memosCount}
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <a
                href="/orders"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('orders');
                }}
                className="w-full min-h-[42px] px-4 py-2 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-xl flex items-center justify-between cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#4F46E5]" />
                  {tr('সব অর্ডার ও PDF মেমো', 'All Orders & PDF Memos')}
                </span>
                <ArrowRight className="w-4 h-4 text-zinc-500" />
              </a>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('shop');
                }}
                className="w-full min-h-[42px] px-4 py-2 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-xl flex items-center justify-between cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[#4F46E5]" />
                  {tr('জুতার কালেকশন দেখুন', 'Browse Footwear Store')}
                </span>
                <ArrowRight className="w-4 h-4 text-zinc-500" />
              </a>
            </div>
          </div>

          {/* Wholesale Partner Card (Customer / Wholesaler only — never shown to Dashboard Staff) */}
          {!isDashboardUser && (
            <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-zinc-900">
                <Building2 className="w-4 h-4 text-[#4F46E5]" />
                <h2 className="font-display text-sm font-bold">
                  {tr('হোলসেল B2B স্ট্যাটাস', 'Wholesale B2B Status')}
                </h2>
              </div>

              {profile.wholesalerStatus === 'APPROVED' ? (
                <div className="space-y-2 text-xs text-zinc-600">
                  <p className="font-semibold text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    {tr('অনুমোদিত হোলসেল পার্টনার', 'Verified Wholesale Partner')}
                  </p>
                  {profile.companyName && (
                    <p>
                      {tr('প্রতিষ্ঠান:', 'Company:')}{' '}
                      <strong className="text-zinc-900">{profile.companyName}</strong>
                    </p>
                  )}
                  {profile.discountPercent > 0 && (
                    <p>
                      {tr('পার্টনার ডিসকাউন্ট:', 'Partner Discount:')}{' '}
                      <strong className="font-mono text-zinc-900">
                        {profile.discountPercent}%
                      </strong>
                    </p>
                  )}
                  {shopSettings.pageVisibility?.wholesalePortal !== false ? (
                    <a
                      href="/wholesale"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate('wholesale');
                      }}
                      className="mt-2 w-full min-h-[42px] inline-flex items-center justify-center py-2 px-4 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer transition-colors"
                    >
                      {tr('বাল্ক অর্ডার শিট খুলুন', 'Open Bulk Order Sheet')}
                    </a>
                  ) : (
                    <p className="mt-2 p-2.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl">
                      {tr(
                        'ওয়েবসাইট হোলসেল অর্ডার পেজ বর্তমানে অ্যাডমিন কর্তৃক বন্ধ রাখা হয়েছে।',
                        'Website Wholesale Order portal is currently turned off by Admin.'
                      )}
                    </p>
                  )}
                </div>
              ) : profile.wholesalerStatus === 'PENDING' ? (
                <div className="space-y-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 p-3.5 rounded-xl">
                  <p className="font-semibold flex items-center gap-1.5">
                    <Clock className="w-4 h-4 shrink-0" />
                    {tr('আবেদন পর্যালোচনাধীন', 'Application Under Review')}
                  </p>
                  <p>
                    {tr('প্রতিষ্ঠান:', 'Business:')} {profile.companyName || profile.name}.{' '}
                    {tr(
                      'অ্যাডমিন অনুমোদন করলে আপনি হোলসেল পেজ দেখতে ও বাল্ক অর্ডার করতে পারবেন।',
                      'Once approved by Admin, the Wholesale page will unlock so you can place bulk orders.'
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-3 text-xs text-zinc-600">
                  {profile.wholesalerStatus === 'REJECTED' && (
                    <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl">
                      {tr(
                        'আপনার পূর্ববর্তী হোলসেল আবেদনটি বাতিল হয়েছিল। সঠিক তথ্য দিয়ে পুনরায় আবেদন করতে পারেন।',
                        'Your previous wholesale application was declined. You can update details and re-apply.'
                      )}
                    </div>
                  )}

                  {wsApplyMsg && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl">
                      {wsApplyMsg}
                    </div>
                  )}

                  <p className="leading-relaxed">
                    {tr(
                      'আপনার কি জুতার দোকান আছে? এখান থেকেই পাইকারি পার্টনার অ্যাকাউন্টের জন্য আবেদন করুন।',
                      'Own a retail shoe store? Apply right here for wholesale partner access and factory-tier rates.'
                    )}
                  </p>

                  {!wsFormOpen ? (
                    <button
                      type="button"
                      onClick={() => {
                        setWsApplyErr(null);
                        setWsFormOpen(true);
                      }}
                      className="w-full min-h-[42px] inline-flex items-center justify-center py-2 px-4 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer transition-colors"
                    >
                      {profile.wholesalerStatus === 'REJECTED'
                        ? tr('পুনরায় হোলসেল আবেদন করুন', 'Re-apply for Wholesale')
                        : tr('হোলসেল অ্যাকাউন্টের আবেদন করুন', 'Apply for Wholesale Account')}
                    </button>
                  ) : (
                    <form onSubmit={handleWholesaleApply} className="space-y-3 pt-1">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                          {tr('দোকান / প্রতিষ্ঠানের নাম', 'Shop / Company Name')} *
                        </label>
                        <input
                          type="text"
                          required
                          value={wsCompanyName}
                          onChange={(e) => setWsCompanyName(e.target.value)}
                          placeholder={tr('যেমন: মদিনা শুজ হাউজ', 'e.g., Madina Shoe House')}
                          className="w-full min-h-[40px] px-3 py-2 text-xs border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                          {tr('ব্যবসায়িক মোবাইল নম্বর', 'Business Phone')} *
                        </label>
                        <input
                          type="tel"
                          required
                          value={wsPhone}
                          onChange={(e) => setWsPhone(e.target.value)}
                          placeholder="017XXXXXXXX"
                          className="w-full min-h-[40px] px-3 py-2 text-xs font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                          {tr('ট্রেড লাইসেন্স / NID (ঐচ্ছিক)', 'Trade License / NID (Optional)')}
                        </label>
                        <input
                          type="text"
                          value={wsTradeLicense}
                          onChange={(e) => setWsTradeLicense(e.target.value)}
                          placeholder="TL-2026-XXXX"
                          className="w-full min-h-[40px] px-3 py-2 text-xs border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                          {tr('দোকান / মার্কেটের ঠিকানা', 'Shop / Market Address')} *
                        </label>
                        <textarea
                          rows={2}
                          required
                          value={wsAddress}
                          onChange={(e) => setWsAddress(e.target.value)}
                          placeholder={tr('মার্কেটের নাম, দোকান নং, জেলা', 'Market Name, Shop No, District')}
                          className="w-full px-3 py-2 text-xs border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>

                      {wsApplyErr && (
                        <div className="p-2.5 text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
                          {wsApplyErr}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setWsFormOpen(false)}
                          className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-zinc-600 bg-zinc-100 hover:bg-zinc-200 rounded-xl cursor-pointer"
                        >
                          {tr('বাতিল', 'Cancel')}
                        </button>
                        <button
                          type="submit"
                          disabled={wsSubmitting}
                          className="flex-1 min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer disabled:opacity-50"
                        >
                          {wsSubmitting
                            ? tr('পাঠানো হচ্ছে...', 'Submitting...')
                            : tr('আবেদন জমা দিন', 'Submit Application')}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Website Language Card */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-zinc-900">
              <Languages className="w-4 h-4 text-[#4F46E5]" />
              <h2 className="font-display text-sm font-bold">
                {tr('ওয়েবসাইটের ভাষা', 'Website Language')}
              </h2>
            </div>
            <p className="text-xs text-zinc-500">
              {tr(
                'সম্পূর্ণ ওয়েবসাইট বাংলা বা ইংরেজিতে পরিবর্তন করুন।',
                'Switch the entire website between Bengali and English.'
              )}
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`min-h-[40px] px-3 py-2 text-xs font-semibold rounded-xl border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  lang === 'bn'
                    ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                    : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                {lang === 'bn' && <CheckCircle2 className="w-3.5 h-3.5" />}
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-h-[40px] px-3 py-2 text-xs font-semibold rounded-xl border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  lang === 'en'
                    ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                    : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                {lang === 'en' && <CheckCircle2 className="w-3.5 h-3.5" />}
                English
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Orders & Due Breakdown + Editable Personal Details + Password Security */}
        <div className="lg:col-span-8 space-y-6">
          {/* My Orders & Due Overview Card */}
          <section className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[#4F46E5]" />
                  <h2 className="font-display text-lg font-bold text-zinc-900">
                    {tr('আমার অর্ডার ও বকেয়া হিসাব', 'My Orders & Due Breakdown')}
                  </h2>
                </div>
                <p className="text-xs text-zinc-500 mt-1">
                  {tr(
                    'আপনার সকল অর্ডার, পরিশোধিত টাকা এবং বাকি (বকেয়া) টাকার বিবরণ এখানে দেখুন।',
                    'Track all your placed orders, paid amounts, and remaining due balance at a glance.'
                  )}
                </p>
              </div>

              <a
                href="/orders"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('orders');
                }}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#dfe2ff] rounded-xl cursor-pointer transition-colors"
              >
                <span>{tr('সব অর্ডার ও মেমো দেখুন', 'View All Orders')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </a>
            </div>

            {/* Compact 4-Metric Financial Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80">
                <p className="text-[11px] text-zinc-500">{tr('মোট অর্ডার', 'Orders')}</p>
                <p className="font-mono text-lg font-bold text-zinc-900 tabular-nums mt-0.5">
                  {orders.length}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80">
                <p className="text-[11px] text-zinc-500">{tr('মোট বিল', 'Total Bill')}</p>
                <p className="font-mono text-base font-bold text-zinc-900 tabular-nums mt-0.5">
                  {formatBDT(totalBilled)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80">
                <p className="text-[11px] text-emerald-700">{tr('মোট জমা', 'Total Paid')}</p>
                <p className="font-mono text-base font-bold text-emerald-700 tabular-nums mt-0.5">
                  {formatBDT(totalPaid)}
                </p>
              </div>
              <div
                className={`p-3.5 rounded-xl border ${
                  totalDue > 0
                    ? 'bg-rose-50/80 border-rose-200'
                    : 'bg-emerald-50/40 border-emerald-200/80'
                }`}
              >
                <p
                  className={`text-[11px] font-medium ${
                    totalDue > 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {tr('মোট বাকি (বকেয়া)', 'Total Due')}
                </p>
                <p
                  className={`font-mono text-base font-bold tabular-nums mt-0.5 ${
                    totalDue > 0 ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {formatBDT(totalDue)}
                </p>
              </div>
            </div>

            {ordersLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((k) => (
                  <div key={k} className="h-16 bg-zinc-50 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : visibleOrders.length === 0 ? (
              <div className="py-8 text-center space-y-3 bg-zinc-50/70 border border-dashed border-zinc-200 rounded-xl px-4">
                <ShoppingBag className="w-8 h-8 text-zinc-400 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-zinc-800">
                    {tr('এখনো কোনো অর্ডার নেই', 'No orders placed yet')}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {tr(
                      'অর্ডার করলে এখানে প্রতিটি অর্ডার, পরিশোধ ও বকেয়া হিসাব দেখতে পাবেন।',
                      'Your order history, payments, and remaining dues will appear here.'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('shop')}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer transition-colors"
                >
                  {tr('শপ থেকে অর্ডার করুন', 'Explore Footwear Store')}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-zinc-100 border border-zinc-200/80 rounded-xl overflow-hidden">
                {visibleOrders.map((order) => {
                  const statusMeta = getOrderStatusBadge(order.status);
                  const itemCount = (order.items || []).reduce((s, it) => s + it.quantity, 0);
                  const firstTitle =
                    order.items?.[0]?.productTitle ||
                    tr('জুতার অর্ডার', 'Footwear Order');
                  const extraItems = (order.items?.length || 0) - 1;
                  const netBill = Math.max(
                    0,
                    (order.totalAmount || 0) - (order.refundedAmount || 0)
                  );
                  const due = Math.max(0, order.dueAmount || 0);

                  return (
                    <div
                      key={order.id}
                      onClick={() => onNavigate('orders')}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onNavigate('orders');
                        }
                      }}
                      className="p-3.5 sm:px-4 hover:bg-zinc-50/90 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#4F46E5]">
                            #{order.orderNumber}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${statusMeta.cls}`}
                          >
                            {statusMeta.label}
                          </span>
                          <span className="text-[11px] font-mono text-zinc-400">
                            {formatOrderDate(order.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-zinc-800 truncate">
                          {firstTitle}
                          {extraItems > 0
                            ? ` +${extraItems} ${tr('আরও', 'more')}`
                            : ''}{' '}
                          <span className="text-zinc-500 font-normal">
                            ({itemCount} {tr('জোড়া', 'pairs')})
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 text-right">
                        <div>
                          <p className="text-[10px] text-zinc-500">
                            {tr('মোট বিল', 'Bill')}
                          </p>
                          <p className="font-mono text-xs font-bold text-zinc-900 tabular-nums">
                            {formatBDT(netBill)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-zinc-500">
                            {tr('জমা', 'Paid')}
                          </p>
                          <p className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                            {formatBDT(order.paidAmount || 0)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-zinc-500">
                            {tr('বাকি', 'Due')}
                          </p>
                          <p
                            className={`font-mono text-xs font-bold tabular-nums ${
                              due > 0 ? 'text-rose-600' : 'text-emerald-700'
                            }`}
                          >
                            {formatBDT(due)}
                          </p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-zinc-400 hidden sm:block" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {orders.length > 6 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => onNavigate('orders')}
                  className="text-xs font-semibold text-[#4F46E5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>
                    {tr(
                      `আরও ${orders.length - 6}টি অর্ডার ও মেমো দেখুন`,
                      `View ${orders.length - 6} more orders & memos`
                    )}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </section>

          {/* Editable Personal & Delivery Profile */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-7 space-y-5">
            <div className="border-b border-zinc-100 pb-4 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-[#4F46E5]" />
                  <h2 className="font-display text-lg font-bold text-zinc-900">
                    {tr('ব্যক্তিগত ও ডেলিভারি তথ্য', 'Personal & Delivery Details')}
                  </h2>
                </div>
                <p className="text-xs text-zinc-500 mt-1">
                  {tr(
                    'চেকআউটের সময় এই তথ্যগুলো স্বয়ংক্রিয়ভাবে ব্যবহৃত হবে এবং অফিসিয়াল ক্যাশ মেমোতে প্রদর্শিত হবে।',
                    `These details automatically pre-fill during checkout and appear on your official ${shopSettings.shopName} cash memos.`
                  )}
                </p>
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    {tr('সম্পূর্ণ নাম', 'Full Name')}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    {tr('মোবাইল নম্বর', 'Phone Number')}
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  {tr('নিবন্ধিত ইমেইল', 'Registered Email')}
                </label>
                <input
                  type="email"
                  readOnly
                  value={profile.email}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-zinc-50 text-zinc-500 border border-zinc-200 rounded-xl cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  {tr('ডিফল্ট ডেলিভারি / দোকানের ঠিকানা', 'Default Delivery / Shop Address')}
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3.5 pointer-events-none" />
                  <textarea
                    rows={3}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={tr('বাসা, রোড, এলাকা, জেলা', 'House, Road, Area, District')}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>
              </div>

              {savedMsg && (
                <div className="p-3.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {savedMsg}
                </div>
              )}

              {saveErr && (
                <div className="p-3.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl">
                  {saveErr}
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {saving
                    ? tr('সংরক্ষণ হচ্ছে...', 'Saving Changes...')
                    : tr('প্রোফাইল সেভ করুন', 'Save Profile Details')}
                </button>
              </div>
            </form>
          </div>

          <PasswordSecurityCard accentVariant="indigo" />
        </div>
      </div>
    </div>
  );
}
