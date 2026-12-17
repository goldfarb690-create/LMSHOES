import { CheckCircle2, Clock, Download, FileText, Package, RotateCcw, Search, Truck, X, XCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useShopSettings } from '../context/ShopSettingsContext';
import { apiFetch, formatBDT } from '../lib/api';
import { downloadMemoPdf } from '../lib/memoPdf';
import type { InvoiceMemo, Order } from '../types';
import { AuthPortal } from './AuthPortal';
import { MemoModal } from './MemoModal';

export function OrdersView() {
  const { profile } = useAuth();
  const { tr } = usePreferences();
  const { shopSettings } = useShopSettings();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeMemo, setActiveMemo] = useState<InvoiceMemo | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        (o.memo?.memoNumber.toLowerCase().includes(q) ?? false) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        (o.shippingAddress || '').toLowerCase().includes(q) ||
        o.orderType.toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q) ||
        new Date(o.createdAt)
          .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
          .toLowerCase()
          .includes(q) ||
        o.items.some(
          (it) =>
            it.productTitle.toLowerCase().includes(q) ||
            it.sku.toLowerCase().includes(q)
        )
    );
  }, [orders, searchQuery]);

  const loadOrders = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<Order[]>('/api/orders/my');
      setOrders(data);
    } catch (err: any) {
      setError(err?.message || tr('অর্ডার লোড করা যায়নি', 'Unable to load orders'));
    } finally {
      setLoading(false);
    }
  }, [profile, tr]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const renderStatus = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {tr('সম্পন্ন', 'Completed')}
          </span>
        );
      case 'SHIPPED':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
            <Truck className="w-3.5 h-3.5" />
            {tr('পাঠানো হয়েছে', 'Shipped')}
          </span>
        );
      case 'CONFIRMED':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-900">
            <Package className="w-3.5 h-3.5" />
            {tr('নিশ্চিত', 'Confirmed')}
          </span>
        );
      case 'RETURNED':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
            <RotateCcw className="w-3.5 h-3.5" />
            {tr('রিটার্ন সম্পন্ন', 'Returned')}
          </span>
        );
      case 'PARTIAL_RETURN':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
            <RotateCcw className="w-3.5 h-3.5" />
            {tr('আংশিক রিটার্ন', 'Partial Return')}
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
            <XCircle className="w-3.5 h-3.5" />
            {tr('বাতিল', 'Cancelled')}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
            <Clock className="w-3.5 h-3.5" />
            {tr('পেন্ডিং', 'Pending')}
          </span>
        );
    }
  };

  if (!profile) {
    return (
      <AuthPortal
        titleOverride={tr(
          'আপনার অর্ডার ও মেমো দেখতে সাইন ইন করুন',
          'Sign In to View Your Orders & Memos'
        )}
        subtitleOverride={tr(
          'প্রতিটি খুচরা ও হোলসেল অর্ডারের লাইভ স্ট্যাটাস দেখুন এবং অফিসিয়াল PDF ক্যাশ মেমো ডাউনলোড করুন।',
          'Track live order status and download official PDF cash memos for every completed retail or wholesale purchase.'
        )}
      />
    );
  }

  return (
    <div className="w-[92%] sm:w-[85%] mx-auto py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            {tr('ক্রয় ও বিলিং ইতিহাস', 'Purchase & Billing History')}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 mt-1">
            {tr('আমার অর্ডার ও অফিসিয়াল মেমো', 'My Orders & Official Memos')}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr(
                'অর্ডার, মেমো, পণ্য বা তারিখ খুঁজুন...',
                'Search order, memo, product, or date...'
              )}
              className="w-full min-h-[44px] pl-10 pr-8 py-2 text-xs bg-white border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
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
          <button
            type="button"
            onClick={loadOrders}
            className="min-h-[44px] px-4 py-2 text-xs font-medium border border-zinc-200 bg-white hover:bg-zinc-50 rounded-xl cursor-pointer shrink-0"
          >
            {tr('রিফ্রেশ', 'Refresh')}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-32 bg-white border border-zinc-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-10 sm:p-12 text-center space-y-2">
          <p className="text-base font-medium text-zinc-900">
            {tr('এখনো কোনো অর্ডার নেই', 'No orders placed yet')}
          </p>
          <p className="text-sm text-zinc-500">
            {tr(
              'শপ বা হোলসেল পোর্টাল থেকে করা আপনার সব অর্ডার এখানে দেখা যাবে।',
              'Orders you place from the shop or wholesale portal—and orders created for you by Admin—will appear here.'
            )}
          </p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-base font-medium text-zinc-900">
            {tr('খোঁজার সাথে কোনো অর্ডার পাওয়া যায়নি', 'No matching orders found')}
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="mt-1 px-4 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg cursor-pointer"
          >
            {tr('সব অর্ডার দেখুন', 'Show all orders')}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredOrders.map((order) => (
            <div
              key={order.id}
              className="bg-white border border-zinc-200 rounded-xl overflow-hidden"
            >
              <div className="px-4 sm:px-5 py-4 bg-zinc-50 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs">
                  <div>
                    <span className="text-zinc-500">{tr('অর্ডার', 'Order')}</span>
                    <p className="font-mono font-bold text-zinc-900 text-sm">
                      {order.orderNumber}
                    </p>
                  </div>
                  <div className="hidden sm:block h-6 w-px bg-zinc-200" />
                  <div>
                    <span className="text-zinc-500">{tr('চ্যানেল', 'Channel')}</span>
                    <p className="font-medium text-zinc-900">
                      {order.orderType}
                      {order.createdByAdminUid
                        ? tr(' · অ্যাডমিন সহায়তায়', ' · Admin Assisted')
                        : ''}
                    </p>
                  </div>
                  <div className="hidden sm:block h-6 w-px bg-zinc-200" />
                  <div>
                    <span className="text-zinc-500">{tr('তারিখ', 'Placed')}</span>
                    <p className="text-zinc-800">
                      {new Date(order.createdAt).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 w-full sm:w-auto">
                  {renderStatus(order.status)}
                  {order.memo && (
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => setActiveMemo(order.memo)}
                        className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-800 bg-white border border-zinc-300 hover:border-zinc-900 rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {tr('মেমো দেখুন', 'View Memo')}
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadMemoPdf(order.memo!.snapshotJson, shopSettings)}
                        className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#a50d25] rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {tr('PDF ডাউনলোড', 'Download PDF')}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-3">
                <div className="divide-y divide-zinc-100">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="py-2.5 flex items-start sm:items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-zinc-900 block sm:inline">
                          {item.productTitle}
                        </span>
                        <span className="text-xs text-zinc-500 block sm:inline sm:ml-2 font-mono mt-0.5 sm:mt-0">
                          {tr('সাইজ', 'Size')} {item.size} · {item.sku} × {item.quantity}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums font-medium text-zinc-900 shrink-0">
                        {formatBDT(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="pt-3 border-t border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                  <span className="text-xs text-zinc-500">
                    {tr('ডেলিভারি ঠিকানা:', 'Deliver to:')} {order.customerName} (
                    {order.customerPhone}) — {order.shippingAddress}
                  </span>
                  <div className="font-mono tabular-nums font-bold text-zinc-900 shrink-0 text-right">
                    <span>
                      {tr('মোট:', 'Total:')} {formatBDT(order.totalAmount)}
                    </span>
                    {order.refundedAmount > 0 && (
                      <span className="block text-xs font-medium text-rose-600">
                        {tr('রিফান্ড:', 'Refunded:')} {formatBDT(order.refundedAmount)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <MemoModal memo={activeMemo} onClose={() => setActiveMemo(null)} />
    </div>
  );
}
