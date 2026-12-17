import React from 'react';
import { DEFAULT_CLIENT_INVOICE_CONFIG } from '../context/ShopSettingsContext';
import { usePreferences } from '../context/PreferencesContext';
import { formatBDT } from '../lib/api';
import type {
  InvoiceStudioConfig,
  MemoSnapshot,
  ShopSettings,
} from '../types';

interface InvoicePaperRendererProps {
  snapshot: MemoSnapshot;
  shopSettings: ShopSettings;
  configOverride?: InvoiceStudioConfig;
}

export function InvoicePaperRenderer({
  snapshot,
  shopSettings,
  configOverride,
}: InvoicePaperRendererProps) {
  const { tr } = usePreferences();
  const cfg: InvoiceStudioConfig = {
    ...DEFAULT_CLIENT_INVOICE_CONFIG,
    ...(shopSettings.invoiceConfig || {}),
    ...(configOverride || {}),
  };

  const accent = cfg.accentColor || '#C8102E';
  const brand = shopSettings.shopName || snapshot.seller.brand;
  const proprietor = shopSettings.proprietorName || snapshot.seller.proprietorName || '';
  const tagline = shopSettings.tagline || snapshot.seller.tagline;
  const address = shopSettings.address || snapshot.seller.address;
  const phone = shopSettings.phone || snapshot.seller.phone;
  const email = shopSettings.email || snapshot.seller.email;
  const website = shopSettings.website || snapshot.seller.website || '';
  const logoUrl = shopSettings.logoUrl || snapshot.seller.logoUrl || '';
  const footerNote =
    shopSettings.memoFooterNote ||
    snapshot.seller.footerNote ||
    `This is a computer-generated official memo from ${brand}.`;

  const isThermal = cfg.templateId === 'pos-thermal' || cfg.paperSize === 'THERMAL_80';
  const isModernBanner = cfg.templateId === 'modern-banner';
  const isMinimal = cfg.templateId === 'minimal-boutique';
  const isWholesaleGrid = cfg.templateId === 'wholesale-ledger';
  const isHeritage = cfg.templateId === 'heritage-stamp';

  if (isThermal) {
    return (
      <div className="bg-white text-zinc-900 max-w-[340px] mx-auto p-5 border border-dashed border-zinc-300 rounded-xl font-mono text-xs space-y-3 shadow-xs">
        <div className="text-center border-b border-dashed border-zinc-300 pb-3 space-y-1">
          {cfg.showLogo && logoUrl && (
            <img
              src={logoUrl}
              alt={brand}
              className="w-11 h-11 mx-auto rounded-lg object-contain border border-zinc-200 bg-white mb-1"
            />
          )}
          <h3 className="text-base font-bold tracking-tight text-zinc-900 uppercase">
            {brand}
          </h3>
          {cfg.showTagline && tagline && (
            <p className="text-[10px] text-zinc-500">{tagline}</p>
          )}
          {cfg.showProprietor && proprietor && (
            <p className="text-[10px] text-zinc-700 font-semibold">
              {tr('প্রো:', 'Prop:')} {proprietor}
            </p>
          )}
          {address && <p className="text-[10px] text-zinc-600">{address}</p>}
          {phone && <p className="text-[10px] text-zinc-600">{phone}</p>}
        </div>

        <div className="text-center">
          <span
            className="inline-block px-2 py-0.5 text-[10px] font-bold text-white rounded"
            style={{ backgroundColor: accent }}
          >
            {cfg.invoiceHeading}
          </span>
        </div>

        <div className="border-b border-dashed border-zinc-300 pb-2.5 space-y-0.5 text-[11px]">
          <div className="flex justify-between">
            <span className="text-zinc-500">
              {snapshot.orderType === 'QUOTATION'
                ? tr('কোটেশন:', 'Quotation:')
                : tr('মেমো:', 'Memo:')}
            </span>
            <span className="font-bold">{snapshot.memoNumber}</span>
          </div>
          {snapshot.orderType !== 'QUOTATION' && (
            <div className="flex justify-between">
              <span className="text-zinc-500">{tr('অর্ডার:', 'Order:')}</span>
              <span>{snapshot.orderNumber}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-zinc-500">{tr('তারিখ:', 'Date:')}</span>
            <span>{new Date(snapshot.issuedAt).toLocaleDateString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-500">
              {snapshot.orderType === 'PURCHASE'
                ? tr('সাপ্লায়ার:', 'Supplier:')
                : tr('ক্রেতা:', 'Buyer:')}
            </span>
            <span className="font-semibold text-right">{snapshot.buyer.name}</span>
          </div>
          {snapshot.buyer.phone && (
            <div className="flex justify-between">
              <span className="text-zinc-500">{tr('ফোন:', 'Phone:')}</span>
              <span>{snapshot.buyer.phone}</span>
            </div>
          )}
        </div>

        <div className="border-b border-dashed border-zinc-300 pb-2.5 space-y-2">
          <div className="flex justify-between font-bold text-[10px] text-zinc-500 uppercase">
            <span>{tr('পণ্য', 'Item')}</span>
            <span>{tr('মোট', 'Total')}</span>
          </div>
          {snapshot.items.map((item, idx) => (
            <div key={idx} className="space-y-0.5">
              <div className="flex justify-between gap-2">
                <span className="font-semibold text-zinc-900">
                  {item.productTitle}
                  {item.size && item.size !== '—' && item.size.toUpperCase() !== 'CARTON'
                    ? ` (${item.size})`
                    : ''}
                </span>
                <span className="font-bold shrink-0">{formatBDT(item.lineTotal)}</span>
              </div>
              <p className="text-[10px] text-zinc-500">
                {item.quantity} x {formatBDT(item.unitPrice)} · {item.sku}
              </p>
            </div>
          ))}
        </div>

        <div className="space-y-1 text-[11px]">
          <div className="flex justify-between">
            <span>{tr('সাবটোটাল', 'Subtotal')}</span>
            <span>{formatBDT(snapshot.subtotal)}</span>
          </div>
          {snapshot.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>{tr('ডিসকাউন্ট', 'Discount')}</span>
              <span>- {formatBDT(snapshot.discountAmount)}</span>
            </div>
          )}
          {(snapshot.lessAmount ?? 0) > 0 && (
            <div className="flex justify-between text-amber-700">
              <span>{tr('লেস', 'Less')}</span>
              <span>- {formatBDT(snapshot.lessAmount ?? 0)}</span>
            </div>
          )}
          {snapshot.shippingFee > 0 && (
            <div className="flex justify-between">
              <span>{tr('ডেলিভারি', 'Shipping')}</span>
              <span>{formatBDT(snapshot.shippingFee)}</span>
            </div>
          )}
          <div
            className="flex justify-between pt-1.5 border-t border-dashed border-zinc-400 text-sm font-bold"
            style={{ color: accent }}
          >
            <span>{tr('সর্বমোট', 'TOTAL')}</span>
            <span>{formatBDT(snapshot.totalAmount)}</span>
          </div>
          {((snapshot.dueAmount ?? 0) > 0 || (snapshot.previousDue ?? 0) > 0) && (
            <>
              {(snapshot.previousDue ?? 0) > 0 && (
                <>
                  <div className="flex justify-between text-amber-700 font-semibold">
                    <span>{tr('পূর্বের বকেয়া', 'Previous Due')}</span>
                    <span>+ {formatBDT(snapshot.previousDue ?? 0)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-zinc-900 border-t border-dashed border-zinc-300 pt-1">
                    <span>{tr('মোট প্রদেয় (বকেয়াসহ)', 'Total Payable')}</span>
                    <span>
                      {formatBDT(
                        snapshot.totalPayableWithPrevious ??
                          snapshot.totalAmount + (snapshot.previousDue ?? 0)
                      )}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>{tr('পরিশোধিত', 'Paid')}</span>
                <span>
                  {formatBDT(snapshot.cashPaidNow ?? snapshot.paidAmount ?? 0)}
                </span>
              </div>
              <div className="flex justify-between text-rose-600 font-bold">
                <span>
                  {(snapshot.previousDue ?? 0) > 0
                    ? tr('সর্বমোট বাকি (Due)', 'Total Balance Due')
                    : tr('বাকি (Due)', 'Due')}
                </span>
                <span>
                  {formatBDT(
                    (snapshot.previousDue ?? 0) > 0
                      ? snapshot.totalDueWithPrevious ??
                          Math.max(
                            0,
                            snapshot.totalAmount +
                              (snapshot.previousDue ?? 0) -
                              (snapshot.cashPaidNow ?? snapshot.paidAmount ?? 0)
                          )
                      : snapshot.dueAmount ?? 0
                  )}
                </span>
              </div>
            </>
          )}
          {cfg.showPaymentSummary && (
            <p className="text-[10px] text-zinc-500 pt-1">
              {tr('পেমেন্ট:', 'Paid via:')} {snapshot.paymentMethod} ({snapshot.orderType})
            </p>
          )}
        </div>

        {cfg.showSignature && (
          <div className="pt-5 flex justify-end">
            <div className="text-center border-t border-zinc-400 pt-1 px-3 text-[10px] text-zinc-600">
              {cfg.signatureLabel}
            </div>
          </div>
        )}

        {cfg.showFooterNote && footerNote && (
          <p className="text-center text-[10px] text-zinc-500 pt-2 border-t border-dashed border-zinc-300">
            {footerNote}
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      className={`bg-white text-zinc-900 text-sm overflow-hidden ${
        isHeritage
          ? 'border-4 border-double p-5 sm:p-7 rounded-xl'
          : isWholesaleGrid
            ? 'border-2 border-zinc-800 p-5 sm:p-7 rounded-lg'
            : 'p-4 sm:p-7 rounded-xl'
      }`}
      style={isHeritage ? { borderColor: accent } : undefined}
    >
      {/* Header Section */}
      {isModernBanner ? (
        <div
          className="rounded-xl p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6"
          style={{ backgroundColor: accent }}
        >
          <div className="flex items-start gap-3.5">
            {cfg.showLogo && logoUrl && (
              <img
                src={logoUrl}
                alt={brand}
                className="w-12 h-12 rounded-xl object-contain bg-white p-1 shrink-0"
              />
            )}
            <div>
              <h3 className="font-display text-2xl font-bold tracking-tight text-white">
                {brand}
              </h3>
              {cfg.showTagline && tagline && (
                <p className="text-xs text-white/80 mt-0.5">{tagline}</p>
              )}
              {cfg.showProprietor && proprietor && (
                <p className="text-xs text-white/90 font-medium mt-1">
                  {tr('প্রোপ্রাইটর:', 'Proprietor:')} {proprietor}
                </p>
              )}
              {address && <p className="text-xs text-white/80 mt-1">{address}</p>}
              <p className="text-xs text-white/80">
                {[phone, email, website].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <div className="sm:text-right space-y-1">
            <p className="text-xs font-bold uppercase tracking-widest text-white/80">
              {cfg.invoiceHeading}
            </p>
            <p className="font-mono text-lg font-bold text-white">{snapshot.memoNumber}</p>
            <p className="text-xs text-white/85">
              {snapshot.orderNumber} · {new Date(snapshot.issuedAt).toLocaleDateString()}
            </p>
          </div>
        </div>
      ) : isMinimal ? (
        <div className="text-center pb-6 mb-6 border-b border-zinc-200 space-y-1.5">
          {cfg.showLogo && logoUrl && (
            <img
              src={logoUrl}
              alt={brand}
              className="w-14 h-14 mx-auto rounded-2xl object-contain border border-zinc-200 bg-white p-1 mb-2"
            />
          )}
          <h3 className="font-display text-2xl font-bold tracking-wide text-zinc-900">
            {brand}
          </h3>
          {cfg.showTagline && tagline && (
            <p className="text-xs uppercase tracking-widest text-zinc-500">{tagline}</p>
          )}
          {cfg.showProprietor && proprietor && (
            <p className="text-xs font-medium text-zinc-700">
              {tr('প্রোপ্রাইটর:', 'Proprietor:')} {proprietor}
            </p>
          )}
          {address && <p className="text-xs text-zinc-500">{address}</p>}
          <p className="text-xs text-zinc-500">
            {[phone, email, website].filter(Boolean).join(' · ')}
          </p>
          <div className="pt-3 flex flex-wrap items-center justify-center gap-3 text-xs">
            <span
              className="px-3 py-1 rounded-full font-semibold text-white"
              style={{ backgroundColor: accent }}
            >
              {cfg.invoiceHeading}
            </span>
            <span className="font-mono font-bold text-zinc-900">{snapshot.memoNumber}</span>
            <span className="text-zinc-500">
              {new Date(snapshot.issuedAt).toLocaleDateString()}
            </span>
          </div>
        </div>
      ) : (
        <div
          className="flex flex-col sm:flex-row sm:justify-between gap-4 pb-5 mb-5 border-b-2"
          style={{ borderColor: isHeritage || isWholesaleGrid ? accent : '#e4e4e7' }}
        >
          <div className="flex items-start gap-3">
            {cfg.showLogo && logoUrl && (
              <img
                src={logoUrl}
                alt={brand}
                className="w-12 h-12 rounded-xl object-contain border border-zinc-200 bg-white shrink-0"
              />
            )}
            <div>
              <h3
                className="font-display text-xl sm:text-2xl font-bold"
                style={{ color: isHeritage ? accent : '#18181b' }}
              >
                {brand}
              </h3>
              {cfg.showTagline && tagline && (
                <p className="text-xs text-zinc-500 mt-0.5">{tagline}</p>
              )}
              {cfg.showProprietor && proprietor && (
                <p className="text-xs font-medium text-zinc-700 mt-1">
                  {tr('প্রোপ্রাইটর:', 'Proprietor:')} {proprietor}
                </p>
              )}
              {address && <p className="text-xs text-zinc-600 mt-1">{address}</p>}
              <p className="text-xs text-zinc-600">
                {[phone, email, website].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>

          <div className="sm:text-right space-y-1">
            <p
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: accent }}
            >
              {cfg.invoiceHeading}
            </p>
            <p className="font-mono font-bold text-zinc-900">{snapshot.memoNumber}</p>
            {snapshot.orderType !== 'QUOTATION' && (
              <p className="text-xs text-zinc-500">
                {tr('অর্ডার:', 'Order:')} {snapshot.orderNumber}
              </p>
            )}
            <p className="text-xs text-zinc-500">
              {tr('তারিখ:', 'Issued:')} {new Date(snapshot.issuedAt).toLocaleString()}
            </p>
          </div>
        </div>
      )}

      {/* Billed To & Meta Block */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl mb-6 ${
          isWholesaleGrid
            ? 'bg-zinc-50 border border-zinc-300'
            : isMinimal
              ? 'border border-zinc-200 bg-transparent'
              : 'bg-zinc-50 border border-zinc-200'
        }`}
      >
        <div>
          <p className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
            {snapshot.orderType === 'PURCHASE'
              ? tr('সাপ্লায়ার (Supplier)', 'Supplier (Purchase From)')
              : snapshot.orderType === 'QUOTATION'
              ? tr('কোটেশন প্রাপক (ক্রেতা / হোলসেলার)', 'Quotation For (Buyer / Wholesaler)')
              : snapshot.orderType === 'WHOLESALE'
              ? tr('হোলসেল ক্রেতা (Billed To)', 'Billed To (Wholesale)')
              : tr('গ্রাহকের নাম ও ঠিকানা', 'Billed To')}
          </p>
          <p className="font-bold text-zinc-900 mt-1">{snapshot.buyer.name}</p>
          {snapshot.buyer.phone && (
            <p className="text-xs text-zinc-600 mt-0.5">{snapshot.buyer.phone}</p>
          )}
          {snapshot.buyer.address && (
            <p className="text-xs text-zinc-600 mt-0.5">{snapshot.buyer.address}</p>
          )}
        </div>
        <div className="sm:text-right">
          <p className="text-[11px] uppercase tracking-wider text-zinc-500 font-semibold">
            {snapshot.orderType === 'PURCHASE'
              ? tr('ক্রয় তথ্য', 'Purchase Details')
              : snapshot.orderType === 'QUOTATION'
              ? tr('কোটেশন তথ্য', 'Quotation Details')
              : tr('বিলিং তথ্য', 'Order Channel')}
          </p>
          <p className="font-medium text-zinc-900 mt-1">
            {snapshot.orderType === 'PURCHASE'
              ? `${brand} ${tr('পণ্য ক্রয় ডেস্ক', 'Purchase Desk')}`
              : snapshot.orderType === 'QUOTATION'
              ? `${brand} ${tr('সেল কোটেশন ডেস্ক', 'Sale Quotation Desk')}`
              : snapshot.createdByAdmin
              ? `${brand} ${tr('অ্যাডমিন সেল', 'Admin Desk')}`
              : tr('সরাসরি অনলাইন অর্ডার', 'Direct Online Order')}
          </p>
          {cfg.showPaymentSummary && (
            <p className="text-xs font-medium text-zinc-600 mt-0.5">
              {snapshot.orderType} · {snapshot.paymentMethod}
            </p>
          )}
          {snapshot.note && (
            <p className="text-xs text-zinc-500 mt-1">
              {tr('নোট:', 'Note:')} {snapshot.note}
            </p>
          )}
        </div>
      </div>

      {/* Items Table */}
      <div className="overflow-x-auto mb-6">
        <table
          className={`w-full text-left border-collapse ${
            isWholesaleGrid ? 'border border-zinc-300' : ''
          }`}
        >
          <thead>
            <tr
              className="text-xs uppercase"
              style={
                isModernBanner || isWholesaleGrid
                  ? { backgroundColor: accent, color: '#ffffff' }
                  : { borderBottom: `2px solid ${accent}`, color: '#52525b' }
              }
            >
              <th className="py-2.5 px-3 font-semibold">
                {tr('পণ্য ও SKU', 'Product & SKU')}
              </th>
              {snapshot.orderType !== 'QUOTATION' && (
                <th className="py-2.5 px-3 font-semibold">{tr('সাইজ', 'Size')}</th>
              )}
              <th className="py-2.5 px-3 font-semibold text-right">
                {tr('পরিমাণ', 'Qty')}
              </th>
              <th className="py-2.5 px-3 font-semibold text-right">
                {tr('একক মূল্য', 'Unit Price')}
              </th>
              <th className="py-2.5 px-3 font-semibold text-right">
                {tr('মোট', 'Line Total')}
              </th>
            </tr>
          </thead>
          <tbody
            className={
              isWholesaleGrid
                ? 'divide-y divide-zinc-300'
                : 'divide-y divide-zinc-100'
            }
          >
            {snapshot.items.map((item, idx) => (
              <tr
                key={idx}
                className={isWholesaleGrid && idx % 2 === 1 ? 'bg-zinc-50/70' : undefined}
              >
                <td className="py-3 px-3">
                  <p className="font-medium text-zinc-900">{item.productTitle}</p>
                  <p className="text-xs font-mono text-zinc-500">
                    {item.sku} · {item.color}
                  </p>
                </td>
                {snapshot.orderType !== 'QUOTATION' && (
                  <td className="py-3 px-3 font-mono text-xs text-zinc-700">
                    {item.size && item.size.toUpperCase() !== 'CARTON' ? item.size : '—'}
                  </td>
                )}
                <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-900">
                  {item.quantity}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-700">
                  {formatBDT(item.unitPrice)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-zinc-900">
                  {formatBDT(item.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <div className="flex justify-end pt-2">
        <div className="w-full max-w-xs space-y-2 text-sm">
          <div className="flex justify-between text-zinc-600">
            <span>{tr('সাবটোটাল', 'Subtotal')}</span>
            <span className="font-mono tabular-nums">{formatBDT(snapshot.subtotal)}</span>
          </div>
          {snapshot.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>{tr('ডিসকাউন্ট', 'Discount')}</span>
              <span className="font-mono tabular-nums">
                - {formatBDT(snapshot.discountAmount)}
              </span>
            </div>
          )}
          {(snapshot.lessAmount ?? 0) > 0 && (
            <div className="flex justify-between text-amber-700">
              <span>{tr('লেস (ছাড়)', 'Less')}</span>
              <span className="font-mono tabular-nums">
                - {formatBDT(snapshot.lessAmount ?? 0)}
              </span>
            </div>
          )}
          {snapshot.shippingFee > 0 && (
            <div className="flex justify-between text-zinc-600">
              <span>{tr('ডেলিভারি চার্জ', 'Shipping')}</span>
              <span className="font-mono tabular-nums">
                {formatBDT(snapshot.shippingFee)}
              </span>
            </div>
          )}
          <div className="flex justify-between pt-2 border-t border-zinc-200 font-bold text-base text-zinc-900">
            <span>{tr('সর্বমোট বিল', 'Grand Total')}</span>
            <span className="font-mono tabular-nums" style={{ color: accent }}>
              {formatBDT(snapshot.totalAmount)}
            </span>
          </div>
          {((snapshot.dueAmount ?? 0) > 0 || (snapshot.previousDue ?? 0) > 0) && (
            <div className="pt-1.5 border-t border-dashed border-zinc-200 space-y-1 text-xs">
              {(snapshot.previousDue ?? 0) > 0 && (
                <>
                  <div className="flex justify-between text-amber-700 font-semibold">
                    <span>{tr('পূর্বের বকেয়া (Previous Due)', 'Previous Due')}</span>
                    <span className="font-mono tabular-nums">
                      + {formatBDT(snapshot.previousDue ?? 0)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-dashed border-zinc-200 font-bold text-zinc-900">
                    <span>{tr('মোট প্রদেয় (বকেয়াসহ)', 'Total Payable')}</span>
                    <span className="font-mono tabular-nums">
                      {formatBDT(
                        snapshot.totalPayableWithPrevious ??
                          snapshot.totalAmount + (snapshot.previousDue ?? 0)
                      )}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>{tr('পরিশোধিত টাকা', 'Paid Amount')}</span>
                <span className="font-mono tabular-nums">
                  {formatBDT(snapshot.cashPaidNow ?? snapshot.paidAmount ?? 0)}
                </span>
              </div>
              <div className="flex justify-between text-rose-600 font-bold">
                <span>
                  {(snapshot.previousDue ?? 0) > 0
                    ? tr('সর্বমোট বাকি (Total Due)', 'Total Balance Due')
                    : tr('বাকি টাকা (Due)', 'Due Amount')}
                </span>
                <span className="font-mono tabular-nums">
                  {formatBDT(
                    (snapshot.previousDue ?? 0) > 0
                      ? snapshot.totalDueWithPrevious ??
                          Math.max(
                            0,
                            snapshot.totalAmount +
                              (snapshot.previousDue ?? 0) -
                              (snapshot.cashPaidNow ?? snapshot.paidAmount ?? 0)
                          )
                      : snapshot.dueAmount ?? 0
                  )}
                </span>
              </div>
            </div>
          )}
          {snapshot.returnSummary && (
            <div className="mt-3 pt-3 border-t border-dashed border-rose-300 space-y-1.5 text-xs">
              <div className="flex justify-between font-semibold text-rose-700">
                <span>
                  {tr('রিটার্ন সমন্বয়', 'Return Adjustment')} (
                  {snapshot.returnSummary.totalReturnedQty} {tr('জোড়া', 'pairs')})
                </span>
                <span className="font-mono tabular-nums">
                  - {formatBDT(snapshot.returnSummary.returnedAmount)}
                </span>
              </div>
              {snapshot.returnSummary.refundedAmount > 0 && (
                <div className="flex justify-between text-zinc-600">
                  <span>
                    {snapshot.orderType === 'PURCHASE'
                      ? tr('সাপ্লায়ারকে ফেরত মূল্য', 'Supplier Return Credit')
                      : tr('কাস্টমারকে রিফান্ড', 'Refunded to Customer')}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatBDT(snapshot.returnSummary.refundedAmount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-1.5 border-t border-zinc-200 font-bold text-sm text-zinc-900">
                <span>{tr('নিট চূড়ান্ত বিল', 'Net Final Total')}</span>
                <span className="font-mono tabular-nums text-emerald-700">
                  {formatBDT(snapshot.returnSummary.netTotalAmount)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Signature Row */}
      {cfg.showSignature && (
        <div className="mt-10 pt-4 flex items-end justify-between gap-6 text-xs text-zinc-600">
          <div className="w-40 border-t border-zinc-300 pt-1.5 text-center">
            {snapshot.orderType === 'PURCHASE'
              ? tr('সাপ্লায়ারের স্বাক্ষর', 'Supplier Signature')
              : tr('ক্রেতার স্বাক্ষর', 'Customer Signature')}
          </div>
          <div className="w-44 border-t border-zinc-300 pt-1.5 text-center font-medium text-zinc-800">
            {cfg.signatureLabel}
          </div>
        </div>
      )}

      {/* Footer Note */}
      {cfg.showFooterNote && footerNote && (
        <div className="mt-6 pt-3 border-t border-zinc-100 text-center text-[11px] text-zinc-500">
          {footerNote}
        </div>
      )}
    </div>
  );
}
