import {
  ArrowRight,
  Building2,
  FileText,
  Footprints,
  Globe,
  Layers,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Truck,
  UserCheck,
} from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useShopSettings } from '../context/ShopSettingsContext';
import type { ActiveView } from './Navbar';

interface AboutViewProps {
  onNavigate: (view: ActiveView) => void;
  totalCatalogModels?: number;
}

function SafeAboutImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 text-zinc-400">
        <Footprints className="w-10 h-10 mb-2 opacity-60" />
        <span className="text-xs font-medium max-w-[24ch]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function AboutView({ onNavigate, totalCatalogModels = 0 }: AboutViewProps) {
  const { profile } = useAuth();
  const { tr } = usePreferences();
  const { shopSettings } = useShopSettings();

  const brand = shopSettings.shopName || 'LM SHOES';
  const canAccessWholesale =
    shopSettings.pageVisibility?.wholesalePortal !== false &&
    (profile?.role === 'ADMIN' ||
      (profile?.role === 'WHOLESALER' && profile?.wholesalerStatus === 'APPROVED'));

  const pillars = [
    {
      index: '01.',
      icon: Layers,
      titleBn: 'খাঁটি উপাদান ও নিখুঁত ফিনিশিং',
      titleEn: 'Selected Materials & Lasting Craft',
      descBn:
        'ফরমাল চামড়ার অক্সফোর্ড, আরামদায়ক সুয়েড লোফার কিংবা প্রতিদিনের স্পোর্টস রানার—প্রতিটি জুতার সোল, ইনসোল এবং স্টিচিং প্যাকিংয়ের আগে হাতে যাচাই করা হয়।',
      descEn:
        'From full-grain leather dress pairs to breathable athletic runners and suede loafers, every pair is inspected for stitching, sole resilience, and true-to-size comfort before packing.',
    },
    {
      index: '02.',
      icon: Building2,
      titleBn: 'খুচরা ও হোলসেল—একই মানের নিশ্চয়তা',
      titleEn: 'Retail Convenience & Wholesale Scale',
      descBn:
        'এক জোড়া জুতা ঘরে বসে অর্ডার করুন অথবা অনুমোদিত হোলসেল পার্টনার হিসেবে কার্টন-ভিত্তিক অর্ডার করুন—উভয় ক্ষেত্রেই সরাসরি ওয়্যারহাউস থেকে ন্যায্য মূল্যে সরবরাহ করা হয়।',
      descEn:
        'Whether ordering a single pair for personal wear or sourcing multi-size cartons for your retail store, every buyer receives direct warehouse pricing and reliable dispatch.',
    },
    {
      index: '03.',
      icon: FileText,
      titleBn: 'লাইভ স্টক ও তাৎক্ষণিক ডিজিটাল ক্যাশ মেমো',
      titleEn: 'Real-Time Stock & Official Digital Memos',
      descBn:
        'আমাদের নিজস্ব ইনভেন্টরি সিস্টেমের মাধ্যমে প্রতিটি সাইজের সঠিক স্টক দেখানো হয় এবং প্রতিটি সম্পন্ন অর্ডারে স্বয়ংক্রিয় অফিসিয়াল PDF ক্যাশ মেমো তৈরি হয়।',
      descEn:
        'Live inventory tracking ensures accurate size availability before checkout, and every completed purchase generates a permanent official PDF cash memo for your records.',
    },
  ];

  const milestones = [
    {
      value: totalCatalogModels > 0 ? `${totalCatalogModels}+` : '100%',
      labelBn: totalCatalogModels > 0 ? 'সক্রিয় জুতার মডেল' : 'মান যাচাইকৃত কালেকশন',
      labelEn: totalCatalogModels > 0 ? 'Active Footwear Models' : 'Quality Inspected Pairs',
    },
    {
      value: tr('২৪–৪৮ ঘ.', '24–48h'),
      labelBn: 'ঢাকা মেট্রো এক্সপ্রেস ডেলিভারি',
      labelEn: 'Dhaka Express Delivery',
    },
    {
      value: tr('২–৪ দিন', '2–4 Days'),
      labelBn: 'সারা বাংলাদেশে কুরিয়ার ডেলিভারি',
      labelEn: 'Nationwide Courier Coverage',
    },
    {
      value: tr('৭ দিন', '7 Days'),
      labelBn: 'সহজ সাইজ এক্সচেঞ্জ সুবিধা',
      labelEn: 'Hassle-Free Size Exchange',
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-14 sm:space-y-20 pb-16">
        {/* Section 1: Editorial Split Brand Story Hero */}
        <section className="w-[92%] sm:w-[85%] mx-auto pt-8 sm:pt-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex flex-col justify-between gap-6 py-2"
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-widest text-[#C8102E]">
                  <span>{brand}</span>
                  <span aria-hidden="true" className="text-zinc-400">
                    ·
                  </span>
                  <span className="text-zinc-500">
                    {tr('আমাদের সম্পর্কে', 'About Our Brand')}
                  </span>
                </div>

                <h1
                  className="font-display font-bold text-zinc-900 leading-[1.12] tracking-tight"
                  style={{
                    fontSize: 'clamp(2rem, 3.8vw, 3.15rem)',
                    textWrap: 'balance',
                  }}
                >
                  {tr(
                    'আরাম, টেকসই মান এবং বিশ্বাসের সাথে জুতার আধুনিক গন্তব্য।',
                    'Crafted Footwear Built on Comfort, Durability, and Honest Service.'
                  )}
                </h1>

                <p className="text-sm sm:text-base text-zinc-600 leading-relaxed max-w-2xl">
                  {tr(
                    `${brand} শুরু থেকেই মানসম্মত চামড়ার ফরমাল জুতা, ডেইলি স্পোর্টস রানার, আরামদায়ক লোফার এবং নারী ও শিশুদের জুতা গ্রাহকদের হাতে পৌঁছে দিতে কাজ করছে।`,
                    `${brand} brings together full-grain leather dress footwear, lightweight daily runners, hand-finished loafers, and family essentials under one transparent retail and wholesale storefront.`
                  )}
                </p>

                <p className="text-sm text-zinc-600 leading-relaxed max-w-2xl">
                  {shopSettings.tagline
                    ? shopSettings.tagline
                    : tr(
                        'খুচরা ক্রেতাদের জন্য ক্যাশ-অন-ডেলিভারি ও ৭ দিনের সাইজ এক্সচেঞ্জ সুবিধার পাশাপাশি দেশের বিভিন্ন প্রান্তের জুতার শোরুমগুলোর জন্য রয়েছে সরাসরি B2B হোলসেল পোর্টাল।',
                        'For individual buyers we offer Cash on Delivery with doorstep inspection and 7-day size exchanges; for retail businesses we operate a dedicated B2B wholesale portal backed by live warehouse stock.'
                      )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('shop')}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-zinc-900 dark-brand-invert hover:bg-[#C8102E] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{tr('কালেকশন দেখুন', 'Browse Collection')}</span>
                </button>

                {shopSettings.pageVisibility?.wholesalePortal !== false &&
                  (canAccessWholesale ? (
                    <button
                      type="button"
                      onClick={() => onNavigate('wholesale')}
                      className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-zinc-800 bg-white hover:bg-zinc-100 border border-zinc-200 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{tr('হোলসেল B2B পোর্টাল', 'Wholesale Portal')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate('account')}
                      className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-zinc-800 bg-white hover:bg-zinc-100 border border-zinc-200 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{tr('হোলসেল পার্টনার আবেদন', 'Apply for Wholesale')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6"
            >
              <div className="relative h-full min-h-[280px] sm:min-h-[360px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-900">
                <SafeAboutImage
                  src="/src/assets/images/hero_artisan_leather_atelier_1797175677311.jpg"
                  alt={tr(`${brand} জুতার কারুকাজ ও শোরুম`, `${brand} footwear craftsmanship studio`)}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-2 text-white">
                  <div>
                    <p className="text-xs font-medium text-zinc-300">
                      {shopSettings.address || tr('ঢাকা, বাংলাদেশ', 'Dhaka, Bangladesh')}
                    </p>
                    <p className="font-display text-lg font-bold text-white mt-0.5">
                      {brand}
                    </p>
                  </div>
                  {shopSettings.proprietorName && (
                    <p className="text-xs text-zinc-200">
                      {tr('প্রোপ্রাইটর:', 'Proprietor:')} {shopSettings.proprietorName}
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Section 2: Full-Width 4-Column Service Commitments Strip */}
        <section className="w-[92%] sm:w-[85%] mx-auto">
          <div className="bg-white border border-zinc-200 rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 overflow-hidden">
            {milestones.map((item, idx) => (
              <motion.div
                key={item.labelEn}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.35,
                  delay: idx * 0.06,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="p-5 sm:p-6 space-y-1.5"
              >
                <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 tabular-nums">
                  {item.value}
                </p>
                <p className="text-xs sm:text-sm text-zinc-500">
                  {tr(item.labelBn, item.labelEn)}
                </p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Section 3: Our Core Pillars & Craftsmanship Showcase */}
        <section className="w-[92%] sm:w-[85%] mx-auto space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-zinc-200 pb-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#C8102E]">
                {tr('আমাদের কর্মপদ্ধতি ও প্রতিশ্রুতি', 'What Sets Us Apart')}
              </p>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 mt-1"
                style={{ textWrap: 'balance' }}
              >
                {tr('কেন গ্রাহক ও পার্টনাররা আমাদের বেছে নেন', 'Why Shoppers & Partners Trust Us')}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-500 max-w-md">
              {tr(
                'সঠিক উপাদান বাছাই থেকে শুরু করে ডেলিভারি পরবর্তী সেবা—প্রতিটি ধাপেই স্বচ্ছতা।',
                'Transparent standards from material sourcing and stock control to after-sales care.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 space-y-4">
              {pillars.map((pillar, idx) => {
                const Icon = pillar.icon;
                return (
                  <motion.div
                    key={pillar.index}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{
                      duration: 0.4,
                      delay: idx * 0.08,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="bg-white border border-zinc-200 rounded-2xl p-5 sm:p-6 flex items-start gap-4"
                  >
                    <div className="w-11 h-11 rounded-xl bg-zinc-100 border border-zinc-200 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5 text-[#C8102E]" />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <h3 className="font-display text-base sm:text-lg font-bold text-zinc-900">
                        <span className="font-mono text-sm text-[#C8102E] mr-2 tabular-nums">
                          {pillar.index}
                        </span>
                        {tr(pillar.titleBn, pillar.titleEn)}
                      </h3>
                      <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                        {tr(pillar.descBn, pillar.descEn)}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
              <div className="relative min-h-[210px] rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-900">
                <SafeAboutImage
                  src="/src/assets/images/hero_lm_shoes_campaign_1795959575064.jpg"
                  alt={tr('ফরমাল ও চামড়ার কালেকশন', 'Formal leather collection')}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <p className="text-xs text-zinc-300">
                    {tr('ক্লাসিক ও অফিস ফরমাল', 'Formal & Heritage Leather')}
                  </p>
                  <p className="font-display text-base font-bold">
                    {tr('অক্সফোর্ড, ডার্বি ও লোফার', 'Oxfords, Derbies & Loafers')}
                  </p>
                </div>
              </div>

              <div className="relative min-h-[210px] rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-900">
                <SafeAboutImage
                  src="/src/assets/images/hero_athletic_runner_campaign_1797175677018.jpg"
                  alt={tr('স্পোর্টস ও ডেইলি রানার', 'Sports and daily runners')}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <p className="text-xs text-zinc-300">
                    {tr('স্পোর্টস ও দৈনন্দিন ব্যবহার', 'Performance & Daily Wear')}
                  </p>
                  <p className="font-display text-base font-bold">
                    {tr('ব্রিদেবল রানার ও স্নিকার্স', 'Breathable Runners & Sneakers')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Customer Promise & Direct Contact Information */}
        <section className="w-[92%] sm:w-[85%] mx-auto">
          <div className="bg-zinc-900 dark:bg-[#141418] text-white border border-zinc-800 rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-widest text-zinc-400">
                  {tr('যোগাযোগ ও শোরুম তথ্য', 'Showroom & Direct Contact')}
                </p>
                <h2
                  className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight"
                  style={{ textWrap: 'balance' }}
                >
                  {tr(
                    `${brand} এর সাথে সরাসরি যোগাযোগ করুন`,
                    `Connect Directly with ${brand}`
                  )}
                </h2>
                <p className="text-sm text-zinc-300 leading-relaxed max-w-xl">
                  {tr(
                    'জুতার সাইজ, খুচরা অর্ডার ডেলিভারি কিংবা নতুন হোলসেল পার্টনারশিপ সংক্রান্ত যেকোনো তথ্যের জন্য আমাদের সাথে যোগাযোগ করতে পারেন।',
                    'Reach out directly for sizing questions, retail delivery tracking, or wholesale retail partnership inquiries.'
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 text-xs sm:text-sm">
                {shopSettings.proprietorName && (
                  <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
                    <div className="flex items-center gap-2 text-zinc-400 text-xs">
                      <UserCheck className="w-4 h-4 text-[#C8102E]" />
                      <span>{tr('স্বত্বাধিকারী / প্রোপ্রাইটর', 'Proprietor')}</span>
                    </div>
                    <p className="font-semibold text-white">{shopSettings.proprietorName}</p>
                  </div>
                )}

                {shopSettings.phone && (
                  <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
                    <div className="flex items-center gap-2 text-zinc-400 text-xs">
                      <Phone className="w-4 h-4 text-[#C8102E]" />
                      <span>{tr('হেল্পলাইন নম্বর', 'Phone / Helpline')}</span>
                    </div>
                    <a
                      href={`tel:${shopSettings.phone.replace(/\s+/g, '')}`}
                      className="block font-mono font-semibold text-white hover:text-[#FCA5A5] transition-colors"
                    >
                      {shopSettings.phone}
                    </a>
                  </div>
                )}

                {shopSettings.email && (
                  <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
                    <div className="flex items-center gap-2 text-zinc-400 text-xs">
                      <Mail className="w-4 h-4 text-[#C8102E]" />
                      <span>{tr('ইমেইল', 'Email Address')}</span>
                    </div>
                    <a
                      href={`mailto:${shopSettings.email}`}
                      className="block font-medium text-white hover:text-[#FCA5A5] transition-colors break-all"
                    >
                      {shopSettings.email}
                    </a>
                  </div>
                )}

                {shopSettings.address && (
                  <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
                    <div className="flex items-center gap-2 text-zinc-400 text-xs">
                      <MapPin className="w-4 h-4 text-[#C8102E]" />
                      <span>{tr('শোরুম ও ওয়্যারহাউস ঠিকানা', 'Showroom & Address')}</span>
                    </div>
                    <p className="text-zinc-200 leading-relaxed">{shopSettings.address}</p>
                  </div>
                )}

                {shopSettings.website && (
                  <div className="sm:col-span-2 p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
                    <div className="flex items-center gap-2 text-zinc-400 text-xs">
                      <Globe className="w-4 h-4 text-[#C8102E]" />
                      <span>{tr('ওয়েবসাইট', 'Official Website')}</span>
                    </div>
                    <p className="text-zinc-200 break-all">{shopSettings.website}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  icon: ShieldCheck,
                  titleBn: 'ক্যাশ অন ডেলিভারি',
                  titleEn: 'Cash on Delivery',
                  descBn:
                    'ডেলিভারি ম্যানের সামনে জুতা দেখে ও মান যাচাই করে মূল্য পরিশোধের সুবিধা।',
                  descEn:
                    'Verify fit, color, and finishing right upon delivery before settling payment.',
                },
                {
                  icon: Truck,
                  titleBn: '৳ ৫,০০০+ এ ফ্রি ডেলিভারি',
                  titleEn: 'Free Delivery over ৳ 5,000',
                  descBn:
                    'খুচরা অর্ডারে ৫,০০০ টাকার বেশি কেনাকাটায় সম্পূর্ণ ফ্রি ডেলিভারি সুবিধা।',
                  descEn:
                    'Orders of ৳ 5,000 or more automatically qualify for complimentary shipping.',
                },
                {
                  icon: RefreshCw,
                  titleBn: '৭ দিনে সাইজ পরিবর্তন',
                  titleEn: '7-Day Size Exchange',
                  descBn:
                    'অব্যবহৃত ও অরিজিনাল বক্সসহ ৭ দিনের মধ্যে স্টক থাকা অন্য সাইজে সহজ পরিবর্তন।',
                  descEn:
                    'Unworn footwear in original packaging qualifies for quick size exchanges within 7 days.',
                },
                {
                  icon: FileText,
                  titleBn: 'অফিসিয়াল PDF ক্যাশ মেমো',
                  titleEn: 'Official PDF Cash Memo',
                  descBn:
                    'প্রতিটি অর্ডার সম্পন্ন হওয়ার সাথে সাথে আপনার অ্যাকাউন্ট থেকে মেমো ডাউনলোড করুন।',
                  descEn:
                    'Download your permanent, formatted cash memo PDF anytime from My Orders.',
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.titleEn}
                    className="p-5 rounded-xl bg-white/5 border border-white/10 space-y-2"
                  >
                    <Icon className="w-5 h-5 text-[#C8102E]" />
                    <h3 className="font-display text-base font-semibold text-white">
                      {tr(card.titleBn, card.titleEn)}
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      {tr(card.descBn, card.descEn)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Clean Footer */}
        <footer className="w-[92%] sm:w-[85%] mx-auto pt-8 border-t border-zinc-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex flex-wrap items-center gap-2.5">
            {shopSettings.logoUrl && (
              <img
                src={shopSettings.logoUrl}
                alt={brand}
                className="w-6 h-6 rounded object-contain border border-zinc-200 bg-white shrink-0"
              />
            )}
            <span className="font-display font-bold text-zinc-900 text-sm">{brand}</span>
            {shopSettings.proprietorName && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {tr('প্রোপ্রাইটর:', 'Prop:')} {shopSettings.proprietorName}
                </span>
              </>
            )}
            {shopSettings.address && (
              <>
                <span aria-hidden="true">·</span>
                <span>{shopSettings.address}</span>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <a
              href="/"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onNavigate('shop');
                }
              }}
              className="hover:text-zinc-900 cursor-pointer"
            >
              {tr('শপ ক্যাটালগ', 'Shop Catalog')}
            </a>
            {canAccessWholesale && (
              <a
                href="/wholesale"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    onNavigate('wholesale');
                  }
                }}
                className="hover:text-zinc-900 cursor-pointer"
              >
                {tr('হোলসেল পোর্টাল', 'Wholesale Portal')}
              </a>
            )}
            <span>
              © {new Date().getFullYear()} {brand}
            </span>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
