import {
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  Image as ImageIcon,
  Palette,
  Plus,
  RotateCcw,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { usePreferences } from '../context/PreferencesContext';
import {
  DEFAULT_CLIENT_BUSINESS_CARD_CONFIG,
  useShopSettings,
} from '../context/ShopSettingsContext';
import { apiFetch } from '../lib/api';
import {
  downloadBusinessCardPdf,
  downloadBusinessCardPng,
} from '../lib/businessCardPdf';
import type {
  BusinessCardStudioConfig,
  BusinessCardTemplateId,
  ShopSettings,
  StaffMember,
} from '../types';
import { BusinessCardRenderer } from './BusinessCardRenderer';

interface BusinessCardStudioViewProps {
  staffList: StaffMember[];
  initialStaffId?: number | null;
  onStaffRefresh: () => Promise<void>;
  onOpenStaffSection?: () => void;
  onNotify?: (msg: string) => void;
  onError?: (err: string) => void;
}

interface CardPreset {
  id: BusinessCardTemplateId;
  nameBn: string;
  nameEn: string;
  descBn: string;
  descEn: string;
  frontBgColor: string;
  accentColor: string;
  secondaryAccentColor: string;
}

const CARD_PRESETS: CardPreset[] = [
  {
    id: 'nexus-circuit',
    nameBn: 'নেক্সাস সার্কিট ওয়েভ',
    nameEn: 'Nexus Circuit Wave',
    descBn: 'গভীর নেভি ফ্রন্ট, গ্লোয়িং সার্কিট ওয়েভ ও ব্যাক সাইডে কার্ভড সায়ান-ব্লু ওয়েভ।',
    descEn: 'Deep navy circuit-wave front & sweeping blue-cyan wave back.',
    frontBgColor: '#071B34',
    accentColor: '#00D2FF',
    secondaryAccentColor: '#0062E6',
  },
  {
    id: 'midnight-gold',
    nameBn: 'মিডনাইট গোল্ড',
    nameEn: 'Midnight Gold Executive',
    descBn: 'ডার্ক চারকোল ফ্রন্ট ও সোনালি-অ্যাম্বার সার্কিট অ্যাকসেন্ট।',
    descEn: 'Charcoal executive backdrop with warm gold wave accents.',
    frontBgColor: '#0F172A',
    accentColor: '#F59E0B',
    secondaryAccentColor: '#B45309',
  },
  {
    id: 'crimson-atelier',
    nameBn: 'ক্রিমসন অ্যাটেলিয়ার',
    nameEn: 'Crimson Signature',
    descBn: 'ফুটওয়্যার শোরুমের জন্য ডিপ ইন্ডিগো-ক্রিমসন হাই-কনট্রাস্ট কার্ড।',
    descEn: 'High-contrast deep obsidian & crimson signature card.',
    frontBgColor: '#18181B',
    accentColor: '#F43F5E',
    secondaryAccentColor: '#C8102E',
  },
  {
    id: 'minimal-slate',
    nameBn: 'মিনিমাল স্লেট গ্রিড',
    nameEn: 'Minimal Slate Edge',
    descBn: 'ক্লিন ফ্রেমযুক্ত মিনিমাল কর্পোরেট ফ্রন্ট ও এজ-স্ট্রাইপ ব্যাক।',
    descEn: 'Clean framed front & sharp vertical edge accent on back.',
    frontBgColor: '#0F172A',
    accentColor: '#6366F1',
    secondaryAccentColor: '#4338CA',
  },
];

const QUICK_PALETTES = [
  { label: 'Nexus Cyan', bg: '#071B34', accent: '#00D2FF', sec: '#0062E6' },
  { label: 'Royal Indigo', bg: '#0F172A', accent: '#60A5FA', sec: '#4F46E5' },
  { label: 'Emerald Pro', bg: '#052E2B', accent: '#34D399', sec: '#059669' },
  { label: 'Crimson Brand', bg: '#18181B', accent: '#FB7185', sec: '#C8102E' },
  { label: 'Amber Gold', bg: '#111827', accent: '#FBBF24', sec: '#D97706' },
];

const FALLBACK_SAMPLE_STAFF: StaffMember = {
  id: 0,
  name: 'Alexander Vance',
  phone: '+880 1711-000880',
  email: 'staff@lmshoes.com',
  designation: 'Sales & Showroom Manager',
  salary: 0,
  nidNumber: '',
  address: 'Gulshan Avenue, Dhaka',
  status: 'ACTIVE',
  createdByUid: 'sample',
  createdAt: new Date().toISOString(),
};

export function BusinessCardStudioView({
  staffList,
  initialStaffId,
  onStaffRefresh,
  onOpenStaffSection,
  onNotify,
  onError,
}: BusinessCardStudioViewProps) {
  const { tr } = usePreferences();
  const { shopSettings, setShopSettings } = useShopSettings();

  const [draft, setDraft] = useState<BusinessCardStudioConfig>(() => ({
    ...DEFAULT_CLIENT_BUSINESS_CARD_CONFIG,
    ...(shopSettings.businessCardConfig || {}),
  }));
  const [selectedStaffId, setSelectedStaffId] = useState<number | null>(
    initialStaffId ?? null
  );
  const [previewSide, setPreviewSide] = useState<'both' | 'front' | 'back'>('both');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE'>('ACTIVE');
  const [saving, setSaving] = useState(false);

  // Quick Add Staff Modal state inside Business Card Studio
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesignation, setNewDesignation] = useState('Sales Executive');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newSalary, setNewSalary] = useState('');
  const [creatingStaff, setCreatingStaff] = useState(false);

  useEffect(() => {
    setDraft({
      ...DEFAULT_CLIENT_BUSINESS_CARD_CONFIG,
      ...(shopSettings.businessCardConfig || {}),
    });
  }, [shopSettings.businessCardConfig]);

  useEffect(() => {
    if (initialStaffId) {
      setSelectedStaffId(initialStaffId);
    }
  }, [initialStaffId]);

  useEffect(() => {
    if (staffList.length === 0) {
      setSelectedStaffId(null);
      return;
    }
    if (!selectedStaffId || !staffList.some((s) => s.id === selectedStaffId)) {
      setSelectedStaffId(staffList[0].id);
    }
  }, [staffList, selectedStaffId]);

  const activeStaff = useMemo(() => {
    return (
      staffList.find((s) => s.id === selectedStaffId) ||
      staffList[0] ||
      FALLBACK_SAMPLE_STAFF
    );
  }, [staffList, selectedStaffId]);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffList.filter((s) => {
      if (statusFilter === 'ACTIVE' && s.status !== 'ACTIVE') return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.designation.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
      );
    });
  }, [staffList, search, statusFilter]);

  const handleSelectPreset = (preset: CardPreset) => {
    setDraft((prev) => ({
      ...prev,
      templateId: preset.id,
      frontBgColor: preset.frontBgColor,
      accentColor: preset.accentColor,
      secondaryAccentColor: preset.secondaryAccentColor,
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await apiFetch<ShopSettings>(
        '/api/admin/business-card-studio',
        {
          method: 'PUT',
          body: JSON.stringify(draft),
        }
      );
      setShopSettings(updated);
      onNotify?.(
        tr(
          'বিজনেস কার্ড ডিজাইন সেভ হয়েছে! সকল স্টাফের কার্ড আপডেট করা হয়েছে।',
          'Business Card design saved and applied to all staff cards.'
        )
      );
    } catch (err: any) {
      onError?.(
        err?.message ||
          tr('কার্ড ডিজাইন সেভ করা যায়নি', 'Failed to save Business Card design')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    setCreatingStaff(true);
    try {
      const created = await apiFetch<StaffMember>('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          phone: newPhone.trim(),
          email: newEmail.trim(),
          designation: newDesignation.trim() || 'Sales Executive',
          salary: newSalary ? Number(newSalary) : 0,
          address: newAddress.trim(),
        }),
      });
      await onStaffRefresh();
      setSelectedStaffId(created.id);
      setQuickAddOpen(false);
      setNewName('');
      setNewPhone('');
      setNewEmail('');
      setNewAddress('');
      setNewSalary('');
      onNotify?.(
        tr(
          `${created.name}-এর স্টাফ প্রোফাইল ও বিজনেস কার্ড তৈরি হয়েছে।`,
          `Added ${created.name} and generated their Business Card.`
        )
      );
    } catch (err: any) {
      onError?.(
        err?.message || tr('স্টাফ যোগ করা যায়নি', 'Failed to add staff member')
      );
    } finally {
      setCreatingStaff(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Studio Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </span>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
              {tr('বিজনেস কার্ড স্টুডিও (Business Card)', 'Business Card Studio')}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
              {tr(
                'প্রতিটি নতুন স্টাফ যোগ করলে স্বয়ংক্রিয়ভাবে তাদের নামে ফ্রন্ট ও ব্যাক ডিজিটাল ও প্রিন্ট-রেডি বিজনেস কার্ড তৈরি হয়ে যাবে।',
                'Every staff member automatically receives a matching Front & Back print-ready business card synced with your shop branding.'
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-xl cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{tr('নতুন স্টাফ ও কার্ড যোগ', 'Quick Add Staff')}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setDraft({ ...DEFAULT_CLIENT_BUSINESS_CARD_CONFIG })
            }
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{tr('ডিফল্ট রিসেট', 'Reset')}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadBusinessCardPng(activeStaff, shopSettings, draft)
            }
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-800 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>{tr('PNG ডাউনলোড', 'Download PNG')}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadBusinessCardPdf(activeStaff, shopSettings, draft)
            }
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-800 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-xl cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{tr('প্রিন্ট PDF', 'Print PDF')}</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="min-h-[40px] inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 rounded-xl cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {saving
                ? tr('সেভ হচ্ছে...', 'Saving...')
                : tr('ডিজাইন সেভ করুন', 'Save Card Design')}
            </span>
          </button>
        </div>
      </div>

      {/* Studio Top Grid: Dark Showcase Stage + Customization Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Showcase Stage */}
        <div className="xl:col-span-8 bg-[#0B1220] border border-zinc-800 rounded-2xl p-5 sm:p-7 space-y-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div className="min-w-0">
              <p className="text-xs text-zinc-400">
                {tr('নির্বাচিত স্টাফ কার্ড প্রিভিউ', 'Active Staff Card Preview')}
              </p>
              <div className="flex items-center gap-2.5 mt-0.5 flex-wrap">
                <h2 className="font-display text-lg font-bold text-white truncate">
                  {activeStaff.name}
                </h2>
                <span className="text-xs text-sky-400 font-medium">
                  · {activeStaff.designation}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {staffList.length > 0 && (
                <select
                  value={activeStaff.id}
                  onChange={(e) => setSelectedStaffId(Number(e.target.value))}
                  aria-label={tr('স্টাফ নির্বাচন', 'Select staff member')}
                  className="min-h-[36px] px-3 py-1.5 text-xs font-medium bg-zinc-900 text-white border border-zinc-700 rounded-xl focus:outline-none focus:border-sky-400"
                >
                  {staffList.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.designation})
                    </option>
                  ))}
                </select>
              )}

              <div className="inline-flex rounded-xl bg-zinc-900 border border-zinc-800 p-1">
                {(
                  [
                    { id: 'both', label: tr('দুই পাশ', 'Both Sides') },
                    { id: 'front', label: tr('সামনে', 'Front') },
                    { id: 'back', label: tr('পিছনে', 'Back') },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPreviewSide(tab.id)}
                    className={`px-3 py-1 text-xs font-medium rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                      previewSide === tab.id
                        ? 'bg-sky-500 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div
            className={`py-4 ${
              previewSide === 'both' ? '' : 'max-w-lg mx-auto'
            }`}
          >
            <BusinessCardRenderer
              staff={activeStaff}
              shopSettings={shopSettings}
              configOverride={draft}
              side={previewSide}
            />
          </div>
        </div>

        {/* Customization Controls */}
        <div className="xl:col-span-4 bg-white border border-zinc-200 rounded-2xl p-5 space-y-5">
          <h2 className="font-display text-sm font-bold text-zinc-900 flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#4F46E5]" />
            <span>{tr('কার্ড টেমপ্লেট ও রঙ কাস্টমাইজ', 'Template & Color Style')}</span>
          </h2>

          {/* Template Picker */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2.5">
            {CARD_PRESETS.map((preset) => {
              const selected = draft.templateId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                    selected
                      ? 'border-[#4F46E5] bg-[#EEF0FF]/40 ring-2 ring-[#4F46E5]/15'
                      : 'border-zinc-200 bg-zinc-50/40 hover:border-zinc-300 hover:bg-white'
                  }`}
                >
                  <span
                    className="w-9 h-6 rounded-md shrink-0 mt-0.5 border border-black/10 relative overflow-hidden"
                    style={{ backgroundColor: preset.frontBgColor }}
                  >
                    <span
                      className="absolute right-0 top-0 bottom-0 w-2.5"
                      style={{
                        background: `linear-gradient(180deg, ${preset.accentColor}, ${preset.secondaryAccentColor})`,
                      }}
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-900 truncate">
                        {tr(preset.nameBn, preset.nameEn)}
                      </span>
                      {selected && (
                        <span className="w-4 h-4 rounded-full bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
                      {tr(preset.descBn, preset.descEn)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick Color Palettes */}
          <div className="space-y-2 pt-1 border-t border-zinc-100">
            <label className="block text-xs font-semibold text-zinc-700">
              {tr('কালার থিম প্রিসেট', 'Quick Color Palettes')}
            </label>
            <div className="flex flex-wrap gap-2">
              {QUICK_PALETTES.map((pal) => {
                const isActive =
                  draft.frontBgColor.toUpperCase() === pal.bg.toUpperCase() &&
                  draft.accentColor.toUpperCase() === pal.accent.toUpperCase();
                return (
                  <button
                    key={pal.label}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        frontBgColor: pal.bg,
                        accentColor: pal.accent,
                        secondaryAccentColor: pal.sec,
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                      isActive
                        ? 'border-[#4F46E5] bg-[#EEF0FF]/60 text-[#4F46E5]'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/10"
                      style={{ backgroundColor: pal.accent }}
                    />
                    <span>{pal.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Color Pickers */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                {tr('ফ্রন্ট ব্যাকগ্রাউন্ড', 'Front BG')}
              </label>
              <input
                type="color"
                value={draft.frontBgColor}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, frontBgColor: e.target.value }))
                }
                className="w-full h-9 rounded-lg border border-zinc-200 cursor-pointer p-0.5 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                {tr('প্রাইমারি গ্লো', 'Glow Accent')}
              </label>
              <input
                type="color"
                value={draft.accentColor}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, accentColor: e.target.value }))
                }
                className="w-full h-9 rounded-lg border border-zinc-200 cursor-pointer p-0.5 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                {tr('ওয়েভ অ্যাকসেন্ট', 'Wave Blue')}
              </label>
              <input
                type="color"
                value={draft.secondaryAccentColor}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    secondaryAccentColor: e.target.value,
                  }))
                }
                className="w-full h-9 rounded-lg border border-zinc-200 cursor-pointer p-0.5 bg-white"
              />
            </div>
          </div>

          {/* Visibility Toggles */}
          <div className="space-y-2 pt-1 border-t border-zinc-100">
            {(
              [
                {
                  key: 'useShopLogoOnFront',
                  bn: 'ফ্রন্টে দোকানের আপলোডকৃত লোগো দেখান',
                  en: 'Use Uploaded Shop Logo on Front',
                },
                {
                  key: 'showSubBrand',
                  bn: 'ফ্রন্টে ব্র্যান্ড সাব-টাইটেল দেখান',
                  en: 'Show Brand Sub-title on Front',
                },
                {
                  key: 'showWebsite',
                  bn: 'ওয়েবসাইট / স্টোর লিংক দেখান',
                  en: 'Show Website on Back',
                },
                {
                  key: 'showEmail',
                  bn: 'ওয়েবসাইটের বদলে ইমেইল দেখান',
                  en: 'Show Staff Email',
                },
                {
                  key: 'showAddress',
                  bn: 'ঠিকানা দেখান',
                  en: 'Show Address on Back',
                },
              ] as const
            ).map((opt) => (
              <label
                key={opt.key}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-zinc-200 bg-zinc-50/60 text-xs text-zinc-700 cursor-pointer hover:bg-zinc-100/70"
              >
                <span>{tr(opt.bn, opt.en)}</span>
                <input
                  type="checkbox"
                  checked={draft[opt.key]}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, [opt.key]: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#4F46E5] rounded cursor-pointer"
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Staff Business Cards Directory Grid (Auto-synced with staffList) */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-4">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#4F46E5]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900">
                {tr(
                  'সকল স্টাফের বিজনেস কার্ড তালিকা',
                  'All Staff Business Cards'
                )}{' '}
                <span className="font-mono text-sm text-[#4F46E5]">
                  ({filteredStaff.length})
                </span>
              </h2>
              <p className="text-xs text-zinc-500">
                {tr(
                  'স্টাফ ম্যানেজমেন্টে নতুন স্টাফ যোগ করার সাথে সাথেই এখানে তাদের কার্ড অটো যুক্ত হবে।',
                  'Cards update automatically whenever staff are added or edited in Staff Management.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr('নাম, পদবী বা ফোন খুঁজুন...', 'Search staff...')}
                className="min-h-[38px] pl-8 pr-3 py-1.5 text-xs border border-zinc-200 rounded-xl w-52 focus:outline-none focus:border-[#4F46E5]"
              />
            </div>

            <div className="inline-flex rounded-xl border border-zinc-200 p-1 bg-zinc-50">
              <button
                type="button"
                onClick={() => setStatusFilter('ACTIVE')}
                className={`px-3 py-1 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                  statusFilter === 'ACTIVE'
                    ? 'bg-white text-[#4F46E5] shadow-xs'
                    : 'text-zinc-600'
                }`}
              >
                {tr('সক্রিয়', 'Active')}
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('ALL')}
                className={`px-3 py-1 text-xs font-medium rounded-lg cursor-pointer transition-colors ${
                  statusFilter === 'ALL'
                    ? 'bg-white text-[#4F46E5] shadow-xs'
                    : 'text-zinc-600'
                }`}
              >
                {tr('সকল', 'All')}
              </button>
            </div>

            {onOpenStaffSection && (
              <button
                type="button"
                onClick={onOpenStaffSection}
                className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-[#4F46E5] bg-[#EEF0FF] hover:bg-[#E0E7FF] rounded-xl cursor-pointer transition-colors whitespace-nowrap"
              >
                {tr('স্টাফ ম্যানেজমেন্টে যান', 'Manage Staff')}
              </button>
            )}
          </div>
        </div>

        {filteredStaff.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-sm text-zinc-500">
              {staffList.length === 0
                ? tr(
                    'এখনও কোনো স্টাফ যোগ করা হয়নি। প্রথম স্টাফ যোগ করলেই এখানে তার বিজনেস কার্ড তৈরি হবে।',
                    'No staff members added yet. Add your first staff member to generate their business card.'
                  )
                : tr(
                    'আপনার অনুসন্ধানের সাথে মিলে এমন কোনো স্টাফ পাওয়া যায়নি।',
                    'No staff members match your current filter.'
                  )}
            </p>
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{tr('নতুন স্টাফ যোগ করুন', 'Add First Staff Member')}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-5">
            {filteredStaff.map((member) => {
              const isSelected = activeStaff.id === member.id;
              return (
                <div
                  key={member.id}
                  onClick={() => setSelectedStaffId(member.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedStaffId(member.id);
                    }
                  }}
                  className={`group rounded-2xl border p-4 transition-all cursor-pointer space-y-3.5 ${
                    isSelected
                      ? 'border-[#4F46E5] bg-[#EEF0FF]/25 ring-2 ring-[#4F46E5]/15'
                      : 'border-zinc-200 bg-zinc-50/40 hover:border-zinc-300 hover:bg-white'
                  }`}
                >
                  {/* Back card preview (shows name, designation & contact info) */}
                  <BusinessCardRenderer
                    staff={member}
                    shopSettings={shopSettings}
                    configOverride={draft}
                    side="back"
                    compact
                  />

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-zinc-900 truncate">
                        {member.name}
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate">
                        {member.designation} · {member.phone}
                      </p>
                    </div>

                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          downloadBusinessCardPng(member, shopSettings, draft)
                        }
                        title={tr('PNG ডাউনলোড', 'Download PNG')}
                        className="px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-lg cursor-pointer"
                      >
                        PNG
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadBusinessCardPdf(member, shopSettings, draft)
                        }
                        title={tr('প্রিন্ট PDF ডাউনলোড', 'Download Print PDF')}
                        className="px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-lg cursor-pointer"
                      >
                        PDF
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Add Staff Modal */}
      {quickAddOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleQuickAddStaff}
            className="bg-white w-full max-w-md rounded-2xl border border-zinc-200 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-zinc-900">
                  {tr('নতুন স্টাফ ও বিজনেস কার্ড তৈরি', 'Add Staff & Generate Card')}
                </h3>
                <p className="text-xs text-zinc-500">
                  {tr(
                    'তথ্য সেভ করার সাথে সাথে স্টুডিওতে তার কার্ড যুক্ত হয়ে যাবে।',
                    'Their Front & Back business card will appear immediately.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickAddOpen(false)}
                className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  {tr('স্টাফের পূর্ণ নাম *', 'Full Name *')}
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Mahmudul Hasan"
                  className="w-full px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    {tr('পদবী (Designation) *', 'Designation *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={newDesignation}
                    onChange={(e) => setNewDesignation(e.target.value)}
                    placeholder="Sales Manager"
                    className="w-full px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    {tr('মোবাইল নম্বর *', 'Phone Number *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+880 1700-000000"
                    className="w-full px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    {tr('ইমেইল (ঐচ্ছিক)', 'Email (Optional)')}
                  </label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="name@lmshoes.com"
                    className="w-full px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    {tr('মাসিক বেতন (ঐচ্ছিক)', 'Monthly Salary')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newSalary}
                    onChange={(e) => setNewSalary(e.target.value)}
                    placeholder="18000"
                    className="w-full px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  {tr('ঠিকানা (ঐচ্ছিক)', 'Branch / Address (Optional)')}
                </label>
                <input
                  type="text"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  placeholder={shopSettings.address}
                  className="w-full px-3.5 py-2 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuickAddOpen(false)}
                className="px-4 py-2 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl cursor-pointer"
              >
                {tr('বাতিল', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={creatingStaff}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 rounded-xl cursor-pointer"
              >
                {creatingStaff
                  ? tr('তৈরি হচ্ছে...', 'Creating...')
                  : tr('স্টাফ ও কার্ড তৈরি করুন', 'Create Staff & Card')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
