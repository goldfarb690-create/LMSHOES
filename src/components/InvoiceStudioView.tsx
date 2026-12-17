import {
  Check,
  CheckCircle2,
  Download,
  FileText,
  Palette,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { usePreferences } from '../context/PreferencesContext';
import {
  DEFAULT_CLIENT_INVOICE_CONFIG,
  useShopSettings,
} from '../context/ShopSettingsContext';
import { apiFetch } from '../lib/api';
import { downloadMemoPdf } from '../lib/memoPdf';
import type {
  InvoiceStudioConfig,
  InvoiceTemplateId,
  MemoSnapshot,
  ShopSettings,
} from '../types';
import { InvoicePaperRenderer } from './InvoicePaperRenderer';

interface InvoiceStudioViewProps {
  onNotify?: (msg: string) => void;
  onError?: (err: string) => void;
}

interface TemplatePreset {
  id: InvoiceTemplateId;
  nameBn: string;
  nameEn: string;
  descBn: string;
  descEn: string;
  recommendedAccent: string;
  recommendedPaper: InvoiceStudioConfig['paperSize'];
}

const TEMPLATE_PRESETS: TemplatePreset[] = [
  {
    id: 'classic-executive',
    nameBn: 'ক্লাসিক এক্সিকিউটিভ',
    nameEn: 'Classic Executive',
    descBn: 'স্ট্যান্ডার্ড প্রফেশনাল ব্যবসায়িক ক্যাশ মেমো ও ট্যাক্স স্টাইল লেআউট।',
    descEn: 'Clean standard business cash memo with clear columns.',
    recommendedAccent: '#C8102E',
    recommendedPaper: 'A4',
  },
  {
    id: 'modern-banner',
    nameBn: 'মডার্ন ব্যানার',
    nameEn: 'Modern Bold Banner',
    descBn: 'উপরে ফুল-কালার ব্র্যান্ড ব্যানার সহ আধুনিক কর্পোরেট ইনভয়েস।',
    descEn: 'Vibrant full-width header banner & bold table strip.',
    recommendedAccent: '#4F46E5',
    recommendedPaper: 'A4',
  },
  {
    id: 'minimal-boutique',
    nameBn: 'মিনিমাল বুটিক',
    nameEn: 'Minimal Boutique',
    descBn: 'সেন্টার-অ্যালাইনড শোরুম ও প্রিমিয়াম ফ্যাশন ব্র্যান্ডের জন্য।',
    descEn: 'Centered luxury showroom header with sleek typography.',
    recommendedAccent: '#18181B',
    recommendedPaper: 'A5',
  },
  {
    id: 'pos-thermal',
    nameBn: 'POS থার্মাল রিসিট (80mm)',
    nameEn: 'POS Thermal 80mm',
    descBn: 'দ্রুত কাউন্টার সেল ও থার্মাল রিসিট প্রিন্টারের জন্য উপযোগী।',
    descEn: 'Compact 80mm counter receipt layout for quick POS sales.',
    recommendedAccent: '#0F172A',
    recommendedPaper: 'THERMAL_80',
  },
  {
    id: 'wholesale-ledger',
    nameBn: 'হোলসেল চালান প্রো',
    nameEn: 'Wholesale Challan Pro',
    descBn: 'পাইকারি ডিলার ও পার্টনারদের জন্য বর্ডারযুক্ত টেবিল লেজার।',
    descEn: 'Structured grid table built for bulk wholesale dealers.',
    recommendedAccent: '#047857',
    recommendedPaper: 'A4',
  },
  {
    id: 'heritage-stamp',
    nameBn: 'হেরিটেজ ডাবল-বর্ডার',
    nameEn: 'Heritage Double-Border',
    descBn: 'চারপাশে ডাবল ফ্রেম বর্ডার সহ ঐতিহ্যবাহী অফিসিয়াল মেমো।',
    descEn: 'Traditional double-framed official stationery cash memo.',
    recommendedAccent: '#B45309',
    recommendedPaper: 'A4',
  },
];

const ACCENT_SWATCHES = [
  '#C8102E',
  '#4F46E5',
  '#0F172A',
  '#047857',
  '#B45309',
  '#0369A1',
  '#7C3AED',
  '#BE123C',
];

const HEADING_PRESETS = [
  'OFFICIAL CASH MEMO',
  'SALES INVOICE',
  'WHOLESALE CHALLAN',
  'TAX INVOICE & RECEIPT',
];

function TemplateMiniThumbnail({
  id,
  accent,
  active,
}: {
  id: InvoiceTemplateId;
  accent: string;
  active: boolean;
}) {
  return (
    <div
      className={`h-24 w-full rounded-lg border bg-white p-2 flex flex-col justify-between overflow-hidden transition-all ${
        active ? 'border-zinc-400 shadow-xs' : 'border-zinc-200'
      }`}
    >
      {id === 'modern-banner' && (
        <div
          className="h-5 rounded px-1.5 flex items-center justify-between"
          style={{ backgroundColor: accent }}
        >
          <span className="h-1.5 w-10 bg-white/90 rounded-full" />
          <span className="h-1.5 w-6 bg-white/60 rounded-full" />
        </div>
      )}
      {id === 'minimal-boutique' && (
        <div className="flex flex-col items-center gap-1 border-b border-zinc-200 pb-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-zinc-200" />
          <span className="h-1.5 w-12 bg-zinc-800 rounded-full" />
          <span
            className="h-1 w-8 rounded-full"
            style={{ backgroundColor: accent }}
          />
        </div>
      )}
      {id === 'pos-thermal' && (
        <div className="mx-auto w-14 h-full border border-dashed border-zinc-300 rounded px-1.5 py-1 flex flex-col justify-between">
          <div className="flex flex-col items-center gap-0.5">
            <span className="h-1.5 w-8 bg-zinc-800 rounded-full" />
            <span
              className="h-1.5 w-10 rounded"
              style={{ backgroundColor: accent }}
            />
          </div>
          <div className="space-y-1">
            <span className="block h-1 w-full bg-zinc-200 rounded-full" />
            <span className="block h-1 w-9 bg-zinc-200 rounded-full" />
          </div>
          <span
            className="block h-1.5 w-full rounded-full"
            style={{ backgroundColor: accent }}
          />
        </div>
      )}
      {id === 'heritage-stamp' && (
        <div
          className="h-full border-2 border-double rounded p-1.5 flex flex-col justify-between"
          style={{ borderColor: accent }}
        >
          <div className="flex justify-between items-center">
            <span
              className="h-1.5 w-10 rounded-full"
              style={{ backgroundColor: accent }}
            />
            <span className="h-1.5 w-5 bg-zinc-300 rounded-full" />
          </div>
          <div className="space-y-1">
            <span className="block h-1 w-full bg-zinc-200 rounded-full" />
            <span className="block h-1 w-full bg-zinc-100 rounded-full" />
          </div>
          <div className="flex justify-end">
            <span
              className="h-1.5 w-8 rounded-full"
              style={{ backgroundColor: accent }}
            />
          </div>
        </div>
      )}
      {(id === 'classic-executive' || id === 'wholesale-ledger') && (
        <>
          <div
            className="flex items-center justify-between pb-1 border-b"
            style={{
              borderColor: id === 'wholesale-ledger' ? accent : '#e4e4e7',
            }}
          >
            <span className="h-2 w-10 bg-zinc-800 rounded-full" />
            <span
              className="h-1.5 w-6 rounded-full"
              style={{ backgroundColor: accent }}
            />
          </div>
          <div
            className="h-2 rounded-xs"
            style={{
              backgroundColor:
                id === 'wholesale-ledger' ? accent : '#f4f4f5',
            }}
          />
        </>
      )}

      {id !== 'pos-thermal' && id !== 'heritage-stamp' && (
        <>
          <div className="space-y-1 my-auto">
            <div className="flex justify-between gap-2">
              <span className="h-1 w-14 bg-zinc-200 rounded-full" />
              <span className="h-1 w-5 bg-zinc-300 rounded-full" />
            </div>
            <div className="flex justify-between gap-2">
              <span className="h-1 w-12 bg-zinc-200 rounded-full" />
              <span className="h-1 w-5 bg-zinc-300 rounded-full" />
            </div>
          </div>
          <div className="flex justify-between items-center pt-1 border-t border-zinc-100">
            <span className="h-1 w-7 bg-zinc-300 rounded-full" />
            <span
              className="h-1.5 w-8 rounded-full"
              style={{ backgroundColor: accent }}
            />
          </div>
        </>
      )}
    </div>
  );
}

export function InvoiceStudioView({
  onNotify,
  onError,
}: InvoiceStudioViewProps) {
  const { tr } = usePreferences();
  const { shopSettings, setShopSettings } = useShopSettings();

  const [draft, setDraft] = useState<InvoiceStudioConfig>(() => ({
    ...DEFAULT_CLIENT_INVOICE_CONFIG,
    ...(shopSettings.invoiceConfig || {}),
  }));
  const [sampleType, setSampleType] = useState<'RETAIL' | 'WHOLESALE'>('RETAIL');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft({
      ...DEFAULT_CLIENT_INVOICE_CONFIG,
      ...(shopSettings.invoiceConfig || {}),
    });
  }, [shopSettings.invoiceConfig]);

  const sampleSnapshot = useMemo<MemoSnapshot>(() => {
    const isWholesale = sampleType === 'WHOLESALE';
    return {
      memoNumber: isWholesale ? 'MEMO-WS-2026-0412' : 'MEMO-RT-2026-0895',
      orderNumber: isWholesale ? 'ORD-WS-8421' : 'ORD-RT-5190',
      orderType: isWholesale ? 'WHOLESALE' : 'RETAIL',
      issuedAt: new Date().toISOString(),
      seller: {
        brand: shopSettings.shopName,
        proprietorName: shopSettings.proprietorName,
        tagline: shopSettings.tagline,
        address: shopSettings.address,
        phone: shopSettings.phone,
        email: shopSettings.email,
        logoUrl: shopSettings.logoUrl,
        website: shopSettings.website,
        footerNote: shopSettings.memoFooterNote,
      },
      buyer: isWholesale
        ? {
            name: 'Rahman Footwear Plaza (Dealer)',
            phone: '+880 1711-223344',
            address: 'Shop 18, New Market Shoe Complex, Chattogram',
          }
        : {
            name: 'Tanvir Ahmed',
            phone: '+880 1812-556677',
            address: 'House 24, Road 7, Dhanmondi, Dhaka',
          },
      paymentMethod: isWholesale ? 'BANK_TRANSFER' : 'CASH',
      createdByAdmin: true,
      items: isWholesale
        ? [
            {
              productTitle: 'LM Venturi Cap-Toe Oxford',
              sku: 'LM-OXF-BLK-42',
              size: '42',
              color: 'Black',
              quantity: 12,
              unitPrice: 3250,
              lineTotal: 39000,
            },
            {
              productTitle: 'LM Savile Penny Loafer',
              sku: 'LM-LOF-TAN-41',
              size: '41',
              color: 'Cognac Tan',
              quantity: 8,
              unitPrice: 2750,
              lineTotal: 22000,
            },
          ]
        : [
            {
              productTitle: 'LM Venturi Cap-Toe Oxford',
              sku: 'LM-OXF-BLK-42',
              size: '42',
              color: 'Black',
              quantity: 1,
              unitPrice: 4690,
              lineTotal: 4690,
            },
            {
              productTitle: 'LM AeroStride Pro Runner',
              sku: 'LM-RUN-WHT-43',
              size: '43',
              color: 'White / Crimson',
              quantity: 1,
              unitPrice: 3490,
              lineTotal: 3490,
            },
          ],
      subtotal: isWholesale ? 61000 : 8180,
      discountAmount: isWholesale ? 1000 : 180,
      lessAmount: isWholesale ? 500 : 0,
      shippingFee: isWholesale ? 0 : 120,
      totalAmount: isWholesale ? 59500 : 8120,
      note: isWholesale
        ? 'Carton #12-14 · Sundarban Courier'
        : 'Gift box requested',
    };
  }, [sampleType, shopSettings]);

  const handleSelectTemplate = (preset: TemplatePreset) => {
    setDraft((prev) => ({
      ...prev,
      templateId: preset.id,
      accentColor: preset.recommendedAccent,
      paperSize: preset.recommendedPaper,
    }));
  };

  const handleResetDefault = () => {
    setDraft({ ...DEFAULT_CLIENT_INVOICE_CONFIG });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await apiFetch<ShopSettings>('/api/admin/invoice-studio', {
        method: 'PUT',
        body: JSON.stringify(draft),
      });
      setShopSettings(updated);
      onNotify?.(
        tr(
          'ইনভয়েস ডিজাইন সফলভাবে সেভ হয়েছে! এখন থেকে সব মেমো ও PDF এই ডিজাইনে হবে।',
          'Invoice Studio template saved! All memos and PDFs will now use this design.'
        )
      );
    } catch (err: any) {
      onError?.(
        err?.message ||
          tr('ইনভয়েস ডিজাইন সেভ করা যায়নি', 'Failed to save Invoice Studio config')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Studio Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                {tr('ইনভয়েস স্টুডিও (Invoice Studio)', 'Invoice Studio')}
              </h1>
              <p className="text-xs sm:text-sm text-zinc-500">
                {tr(
                  'প্রি-বিল্ট ইনভয়েস টেমপ্লেট থেকে পছন্দের ডিজাইন বেছে নিন, কালার ও তথ্য কাস্টমাইজ করুন এবং সেভ করুন।',
                  'Pick from 6 ready-made invoice layouts, customize branding & accent color, and apply globally across all memos & PDFs.'
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleResetDefault}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{tr('ডিফল্ট রিসেট', 'Reset Default')}</span>
          </button>

          <button
            type="button"
            onClick={() => downloadMemoPdf(sampleSnapshot, shopSettings, draft)}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-zinc-800 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{tr('টেস্ট PDF ডাউনলোড', 'Download Sample PDF')}</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="min-h-[40px] inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 rounded-xl cursor-pointer transition-colors shadow-xs"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {saving
                ? tr('সেভ হচ্ছে...', 'Saving...')
                : tr('ইনভয়েস ডিজাইন সেভ করুন', 'Save Invoice Design')}
            </span>
          </button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Templates + Controls */}
        <div className="xl:col-span-5 space-y-5">
          {/* 1. Template Gallery */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-zinc-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#4F46E5]" />
                <span>
                  {tr(
                    '১. রেডিমেড টেমপ্লেট বাছাই করুন (৬টি ডিজাইন)',
                    '1. Choose Pre-Built Template (6 Layouts)'
                  )}
                </span>
              </h2>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#EEF0FF] text-[#4F46E5]">
                {TEMPLATE_PRESETS.length} {tr('টি টেমপ্লেট', 'Templates')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TEMPLATE_PRESETS.map((preset) => {
                const isSelected = draft.templateId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectTemplate(preset)}
                    className={`relative text-left p-3 rounded-xl border transition-all cursor-pointer space-y-2.5 ${
                      isSelected
                        ? 'border-[#4F46E5] bg-[#EEF0FF]/40 ring-2 ring-[#4F46E5]/20'
                        : 'border-zinc-200 bg-zinc-50/40 hover:border-zinc-300 hover:bg-white'
                    }`}
                  >
                    <TemplateMiniThumbnail
                      id={preset.id}
                      accent={
                        isSelected ? draft.accentColor : preset.recommendedAccent
                      }
                      active={isSelected}
                    />
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-zinc-900 truncate">
                          {tr(preset.nameBn, preset.nameEn)}
                        </p>
                        {isSelected && (
                          <span className="w-4 h-4 rounded-full bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500 leading-snug line-clamp-2">
                        {tr(preset.descBn, preset.descEn)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Customization Controls */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-5">
            <h2 className="font-display text-sm font-bold text-zinc-900 flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#4F46E5]" />
              <span>
                {tr('২. কালার, পেপার ও কন্টেন্ট কাস্টমাইজ', '2. Customize Style & Fields')}
              </span>
            </h2>

            {/* Accent Color */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-700">
                {tr('থিম / অ্যাকসেন্ট কালার', 'Theme Accent Color')}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_SWATCHES.map((hex) => {
                  const active =
                    draft.accentColor.toUpperCase() === hex.toUpperCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, accentColor: hex }))
                      }
                      title={hex}
                      className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer flex items-center justify-center ${
                        active
                          ? 'scale-110 border-zinc-900'
                          : 'border-white shadow-xs hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    >
                      {active && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>
                  );
                })}
                <div className="flex items-center gap-1.5 ml-auto">
                  <input
                    type="color"
                    value={draft.accentColor}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        accentColor: e.target.value,
                      }))
                    }
                    className="w-8 h-8 rounded-lg border border-zinc-200 cursor-pointer bg-white p-0.5"
                    aria-label={tr('কাস্টম কালার', 'Custom color picker')}
                  />
                  <input
                    type="text"
                    value={draft.accentColor}
                    maxLength={7}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        accentColor: e.target.value,
                      }))
                    }
                    className="w-20 px-2 py-1.5 text-xs font-mono border border-zinc-200 rounded-lg bg-zinc-50"
                  />
                </div>
              </div>
            </div>

            {/* Invoice Heading */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-700">
                {tr('ইনভয়েস শিরোনাম (Heading)', 'Invoice Heading Title')}
              </label>
              <input
                type="text"
                maxLength={60}
                value={draft.invoiceHeading}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    invoiceHeading: e.target.value,
                  }))
                }
                placeholder="OFFICIAL CASH MEMO"
                className="w-full px-3.5 py-2 text-xs font-medium bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
              <div className="flex flex-wrap gap-1.5">
                {HEADING_PRESETS.map((presetHeading) => (
                  <button
                    key={presetHeading}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        invoiceHeading: presetHeading,
                      }))
                    }
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border cursor-pointer transition-colors ${
                      draft.invoiceHeading === presetHeading
                        ? 'bg-[#EEF0FF] border-[#4F46E5] text-[#4F46E5]'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    {presetHeading}
                  </button>
                ))}
              </div>
            </div>

            {/* Paper Size */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-700">
                {tr('PDF পেপার সাইজ', 'PDF Paper Format')}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'A4', label: 'A4 Standard' },
                    { id: 'A5', label: 'A5 Half Page' },
                    { id: 'THERMAL_80', label: '80mm Thermal' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, paperSize: opt.id }))
                    }
                    className={`py-2 px-2.5 text-xs font-semibold rounded-xl border cursor-pointer transition-colors ${
                      draft.paperSize === opt.id
                        ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                        : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Signature Label */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-700">
                {tr('বিক্রেতার স্বাক্ষর লেবেল', 'Authorized Signature Label')}
              </label>
              <input
                type="text"
                maxLength={60}
                value={draft.signatureLabel}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    signatureLabel: e.target.value,
                  }))
                }
                placeholder="Authorized Signature"
                className="w-full px-3.5 py-2 text-xs bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
            </div>

            {/* Visibility Toggles */}
            <div className="space-y-2 pt-1">
              <label className="block text-xs font-semibold text-zinc-700">
                {tr('তথ্য প্রদর্শন নিয়ন্ত্রণ', 'Visibility Options')}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(
                  [
                    {
                      key: 'showLogo',
                      bn: 'দোকানের লোগো দেখান',
                      en: 'Show Shop Logo',
                    },
                    {
                      key: 'showProprietor',
                      bn: 'প্রোপ্রাইটরের নাম দেখান',
                      en: 'Show Proprietor',
                    },
                    {
                      key: 'showTagline',
                      bn: 'ট্যাগলাইন দেখান',
                      en: 'Show Tagline',
                    },
                    {
                      key: 'showPaymentSummary',
                      bn: 'পেমেন্ট মাধ্যম দেখান',
                      en: 'Show Payment Info',
                    },
                    {
                      key: 'showSignature',
                      bn: 'স্বাক্ষরের লাইন দেখান',
                      en: 'Show Signature Line',
                    },
                    {
                      key: 'showFooterNote',
                      bn: 'ফুটার নোট দেখান',
                      en: 'Show Footer Note',
                    },
                  ] as const
                ).map((item) => {
                  const checked = draft[item.key];
                  return (
                    <label
                      key={item.key}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[#EEF0FF]/40 border-[#4F46E5]/40 text-zinc-900 font-medium'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                      }`}
                    >
                      <span>{tr(item.bn, item.en)}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            [item.key]: e.target.checked,
                          }))
                        }
                        className="w-4 h-4 accent-[#4F46E5] rounded cursor-pointer"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Paper Preview */}
        <div className="xl:col-span-7 space-y-3 xl:sticky xl:top-20">
          <div className="bg-white border border-zinc-200 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-100">
              <div>
                <h2 className="font-display text-sm sm:text-base font-bold text-zinc-900">
                  {tr('লাইভ ইনভয়েস প্রিভিউ', 'Live Invoice Preview')}
                </h2>
                <p className="text-[11px] text-zinc-500">
                  {tr(
                    'সেভ করার পর সব অর্ডার মেমো ও PDF স্বয়ংক্রিয়ভাবে এই ডিজাইন অনুযায়ী তৈরি হবে।',
                    'Real-time preview using your active shop name, logo, and address.'
                  )}
                </p>
              </div>

              <div className="inline-flex rounded-xl border border-zinc-200 p-1 bg-zinc-50">
                <button
                  type="button"
                  onClick={() => setSampleType('RETAIL')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                    sampleType === 'RETAIL'
                      ? 'bg-white text-[#4F46E5] shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {tr('রিটেইল স্যাম্পল', 'Retail Sample')}
                </button>
                <button
                  type="button"
                  onClick={() => setSampleType('WHOLESALE')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                    sampleType === 'WHOLESALE'
                      ? 'bg-white text-[#4F46E5] shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {tr('হোলসেল স্যাম্পল', 'Wholesale Sample')}
                </button>
              </div>
            </div>

            <div className="bg-zinc-100/90 p-3 sm:p-6 rounded-xl border border-zinc-200 overflow-x-auto">
              <div className="memo-paper shadow-md rounded-xl overflow-hidden bg-white">
                <InvoicePaperRenderer
                  snapshot={sampleSnapshot}
                  shopSettings={shopSettings}
                  configOverride={draft}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
