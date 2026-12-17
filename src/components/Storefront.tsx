import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Footprints,
  Layers,
  MapPin,
  PackageCheck,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useShopSettings } from '../context/ShopSettingsContext';
import { formatBDT } from '../lib/api';
import { stripHtmlTags } from '../lib/sanitizeHtml';
import type { Product } from '../types';

function SafeImage({
  src,
  alt,
  className = '',
  darkFallback = false,
}: {
  src: string;
  alt: string;
  className?: string;
  darkFallback?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center p-4 text-center ${
          darkFallback
            ? 'bg-gradient-to-br from-zinc-900 via-zinc-950 to-zinc-900 text-zinc-400'
            : 'bg-gradient-to-br from-zinc-100 via-zinc-200/70 to-zinc-100 text-zinc-500'
        }`}
      >
        <Footprints className="w-8 h-8 mb-2 opacity-60" />
        <span className="text-xs font-medium line-clamp-2 max-w-[18ch]">{alt}</span>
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

interface StorefrontProps {
  products: Product[];
  loading: boolean;
  onSelectProduct: (slug: string) => void;
  onNavigateWholesale: () => void;
  onNavigateAbout?: () => void;
}

interface HeroSlide {
  id: string;
  kickerBn: string;
  kickerEn: string;
  titleBn: string;
  titleEn: string;
  subtitleBn: string;
  subtitleEn: string;
  tabLabelBn: string;
  tabLabelEn: string;
  backdropImage: string;
  spotlightImage: string;
  spotlightTitleBn: string;
  spotlightTitleEn: string;
  spotlightMetaBn: string;
  spotlightMetaEn: string;
  filterGender: 'ALL' | 'MEN' | 'WOMEN' | 'KIDS';
  filterCategory: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'heritage-leather',
    kickerBn: 'ঢাকা ফ্ল্যাগশিপ ও হোলসেল',
    kickerEn: 'FLAGSHIP & WHOLESALE',
    titleBn: 'প্রতিটি পদক্ষেপে নিখুঁত কারুকাজের জুতা।',
    titleEn: 'Crafted Footwear for Every Step.',
    subtitleBn:
      'খাঁটি চামড়ার ফরমাল জুতা, আরামদায়ক রানার ও প্রতিদিনের স্টাইলিশ সংগ্রহ—তাৎক্ষণিক স্টক সিঙ্ক ও অফিসিয়াল ডিজিটাল ক্যাশ মেমো সহ।',
    subtitleEn:
      'Full-grain leather formals, cushioned runners, and everyday essentials backed by real-time warehouse stock and instant digital cash memos.',
    tabLabelBn: 'লেদার হেরিটেজ',
    tabLabelEn: 'Leather Heritage',
    backdropImage: '/src/assets/images/hero_lm_shoes_campaign_1795959575064.jpg',
    spotlightImage: '/src/assets/images/shoe_oxford_black_1795959576222.jpg',
    spotlightTitleBn: 'হ্যান্ডক্রাফটেড অক্সফোর্ড সিরিজ',
    spotlightTitleEn: 'Handcrafted Oxford Series',
    spotlightMetaBn: 'পুরুষ · ফরমাল চামড়া',
    spotlightMetaEn: 'Men · Full-Grain Leather',
    filterGender: 'MEN',
    filterCategory: 'Formal',
  },
  {
    id: 'athletic-runners',
    kickerBn: 'স্পোর্টস ও ডেইলি রানার',
    kickerEn: 'PERFORMANCE RUNNERS',
    titleBn: 'হালকা ওজন, দিনভর স্বচ্ছন্দ গতি।',
    titleEn: 'Lightweight Cushion Built for Motion.',
    subtitleBn:
      'ব্রিদেবল মেশ ও শক-অ্যাবজর্বিং সোল দিয়ে তৈরি আধুনিক স্নিকার্স—দৈনন্দিন হাঁটা, জিম ও ট্র্যাভেলের জন্য উপযুক্ত।',
    subtitleEn:
      'Breathable knit uppers paired with responsive EVA cushioning engineered for daily miles, training, and effortless all-day wear.',
    tabLabelBn: 'স্পোর্টস রানার',
    tabLabelEn: 'Performance Runners',
    backdropImage: '/src/assets/images/hero_athletic_runner_campaign_1797175677018.jpg',
    spotlightImage: '/src/assets/images/shoe_runner_white_1795959576238.jpg',
    spotlightTitleBn: 'এরো-নিট রানার কালেকশন',
    spotlightTitleEn: 'Aero-Knit Runner Collection',
    spotlightMetaBn: 'স্পোর্টস · লাইটওয়েট সোল',
    spotlightMetaEn: 'Sports · Responsive Cushion',
    filterGender: 'ALL',
    filterCategory: 'Sports',
  },
  {
    id: 'artisan-atelier',
    kickerBn: 'কারিগরি স্টুডিও ও B2B কার্টন',
    kickerEn: 'ARTISAN ATELIER & B2B',
    titleBn: 'খুচরা ও পাইকারি—উভয় ক্ষেত্রেই প্রিমিয়াম মান।',
    titleEn: 'Studio-Finished Loafers & Wholesale Ready.',
    subtitleBn:
      'নরম সুয়েড লোফার থেকে শুরু করে নারীদের ব্লক-হিল ও স্কুল জুতা—সরাসরি কারখানা মূল্যে হোলসেল অর্ডার করুন।',
    subtitleEn:
      'From supple suede loafers to women’s sandals and school footwear—order single pairs online or source bulk cartons directly.',
    tabLabelBn: 'লোফার ও স্টুডিও',
    tabLabelEn: 'Artisan Loafers',
    backdropImage: '/src/assets/images/hero_artisan_leather_atelier_1797175677311.jpg',
    spotlightImage: '/src/assets/images/shoe_loafer_tan_1795959576608.jpg',
    spotlightTitleBn: 'সিগনেচার সুয়েড লোফার',
    spotlightTitleEn: 'Signature Suede Loafer',
    spotlightMetaBn: 'হ্যান্ড-স্টিচড · খুচরা ও হোলসেল',
    spotlightMetaEn: 'Hand-Stitched · Retail & Bulk',
    filterGender: 'ALL',
    filterCategory: 'Loafers',
  },
];

const SHOWCASE_CATEGORIES = [
  {
    id: 'formal',
    titleBn: 'ফরমাল লেদার',
    titleEn: 'Formal Leather',
    subtitleBn: 'অফিস ও অনুষ্ঠানের ক্লাসিক',
    subtitleEn: 'Dress Oxfords & Derbies',
    image: '/src/assets/images/shoe_oxford_black_1795959576222.jpg',
    gender: 'ALL' as const,
    category: 'Formal',
  },
  {
    id: 'sports',
    titleBn: 'স্পোর্টস ও রানার',
    titleEn: 'Sports & Runners',
    subtitleBn: 'হালকা ও আরামদায়ক সোল',
    subtitleEn: 'Breathable Daily Sneakers',
    image: '/src/assets/images/shoe_runner_white_1795959576238.jpg',
    gender: 'ALL' as const,
    category: 'Sports',
  },
  {
    id: 'loafers',
    titleBn: 'আরটিসান লোফার',
    titleEn: 'Artisan Loafers',
    subtitleBn: 'স্মার্ট ক্যাজুয়াল স্লিপ-অন',
    subtitleEn: 'Hand-Stitched Slip-Ons',
    image: '/src/assets/images/shoe_loafer_tan_1795959576608.jpg',
    gender: 'ALL' as const,
    category: 'Loafers',
  },
  {
    id: 'women',
    titleBn: 'নারীদের কালেকশন',
    titleEn: "Women's Collection",
    subtitleBn: 'হিল, স্যান্ডেল ও এলিগ্যান্ট',
    subtitleEn: 'Block Heels & Sandals',
    image: '/src/assets/images/shoe_women_heel_sandal_1795959577937.jpg',
    gender: 'WOMEN' as const,
    category: 'ALL',
  },
];

export function Storefront({
  products,
  loading,
  onSelectProduct,
  onNavigateWholesale,
  onNavigateAbout,
}: StorefrontProps) {
  const { profile } = useAuth();
  const { tr } = usePreferences();
  const { shopSettings } = useShopSettings();
  const isWholesalePortalVisible = shopSettings.pageVisibility?.wholesalePortal !== false;
  const canAccessWholesale =
    isWholesalePortalVisible &&
    (profile?.role === 'ADMIN' ||
      (profile?.role === 'WHOLESALER' && profile?.wholesalerStatus === 'APPROVED'));
  const [genderFilter, setGenderFilter] = useState<'ALL' | 'MEN' | 'WOMEN' | 'KIDS'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [activeOrderStep, setActiveOrderStep] = useState(0);
  const [orderFlowPaused, setOrderFlowPaused] = useState(false);

  const activeSlide = HERO_SLIDES[activeSlideIndex];

  useEffect(() => {
    if (heroPaused) return;
    const timer = window.setInterval(() => {
      setActiveSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [heroPaused]);

  useEffect(() => {
    if (orderFlowPaused) return;
    const timer = window.setInterval(() => {
      setActiveOrderStep((prev) => (prev + 1) % 4);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [orderFlowPaused]);

  const activeProducts = useMemo(
    () => products.filter((p) => p.totalShopAvailable > 0),
    [products]
  );

  const categories = useMemo(() => {
    const set = new Set<string>(['ALL']);
    activeProducts.forEach((p) => set.add(p.category));
    return Array.from(set);
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    return activeProducts.filter((p) => {
      if (genderFilter !== 'ALL' && p.gender !== genderFilter) return false;
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const match =
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          stripHtmlTags(p.description).toLowerCase().includes(q) ||
          p.variants.some((v) => v.sku.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [activeProducts, genderFilter, categoryFilter, searchQuery]);

  const featuredMatchForSlide = useMemo(() => {
    return (
      activeProducts.find(
        (p) =>
          p.category.toLowerCase() === activeSlide.filterCategory.toLowerCase() ||
          (activeSlide.filterGender !== 'ALL' && p.gender === activeSlide.filterGender)
      ) || activeProducts[0] || null
    );
  }, [activeProducts, activeSlide]);

  const genderLabel = (g: 'ALL' | 'MEN' | 'WOMEN' | 'KIDS') => {
    switch (g) {
      case 'ALL':
        return tr('সব', 'All');
      case 'MEN':
        return tr('পুরুষ', 'Men');
      case 'WOMEN':
        return tr('নারী', 'Women');
      case 'KIDS':
        return tr('শিশু', 'Kids');
    }
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const applyShowcaseFilter = (gender: 'ALL' | 'MEN' | 'WOMEN' | 'KIDS', category: string) => {
    setGenderFilter(gender);
    setCategoryFilter(
      category !== 'ALL' && categories.includes(category) ? category : 'ALL'
    );
    scrollToSection('collection');
  };

  const getCategoryCount = (gender: 'ALL' | 'MEN' | 'WOMEN' | 'KIDS', category: string) =>
    activeProducts.filter((p) => {
      if (gender !== 'ALL' && p.gender !== gender) return false;
      if (category !== 'ALL' && p.category.toLowerCase() !== category.toLowerCase()) return false;
      return true;
    }).length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-14 sm:space-y-20 pb-14 sm:pb-20 overflow-x-hidden">
        {/* Section 1: Full-Width, 100vh Animated Storefront Hero Carousel */}
        <section
          aria-label={tr('হোম পেজ শোকেস', 'Homepage Showcase')}
          onMouseEnter={() => setHeroPaused(true)}
          onMouseLeave={() => setHeroPaused(false)}
          className="relative w-full min-h-[calc(100svh-3.5rem)] sm:min-h-[calc(100svh-4rem)] bg-zinc-950 overflow-hidden flex flex-col justify-between"
        >
          {/* Animated Full-Bleed Campaign Backdrop */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSlide.id}
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0"
            >
              <SafeImage
                src={activeSlide.backdropImage}
                alt={tr(activeSlide.titleBn, activeSlide.titleEn)}
                darkFallback
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t sm:bg-gradient-to-r from-black/92 via-black/68 to-black/30" />
            </motion.div>
          </AnimatePresence>

          {/* Hero Inner Content Aligned to 85% Website Container */}
          <div className="relative z-10 flex-1 flex items-center py-10 sm:py-14">
            <div className="w-[92%] sm:w-[85%] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Left Column: Staggered Editorial Copy & Primary CTA */}
              <div className="lg:col-span-7">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeSlide.id}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4 sm:space-y-5"
                  >
                    <p className="text-[11px] sm:text-xs font-medium tracking-[0.18em] uppercase text-zinc-300">
                      {shopSettings.shopName || 'LM SHOES'} ·{' '}
                      {tr(activeSlide.kickerBn, activeSlide.kickerEn)}
                    </p>

                    <h1
                      className="font-display font-bold text-white leading-[1.06] tracking-tight max-w-2xl"
                      style={{ fontSize: 'clamp(2rem, 4.3vw, 3.85rem)', textWrap: 'balance' }}
                    >
                      {tr(activeSlide.titleBn, activeSlide.titleEn)}
                    </h1>

                    <p className="text-sm sm:text-base text-zinc-200 max-w-xl leading-relaxed">
                      {tr(activeSlide.subtitleBn, activeSlide.subtitleEn)}
                    </p>

                    <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                      <a
                        href="#collection"
                        onClick={(e) => {
                          e.preventDefault();
                          scrollToSection('collection');
                        }}
                        className="min-h-[46px] inline-flex items-center justify-center gap-2.5 px-7 py-3 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#a50d25] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {tr('কালেকশন দেখুন', 'Explore Collection')}
                        <ArrowRight className="w-4 h-4" />
                      </a>
                      {canAccessWholesale && (
                        <a
                          href="/wholesale"
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                              e.preventDefault();
                              onNavigateWholesale();
                            }
                          }}
                          className="min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 backdrop-blur-xs border border-white/25 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {tr('হোলসেল B2B পোর্টাল', 'Wholesale B2B Portal')}
                        </a>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Right Column: Animated Floating Shoe Spotlight Stage */}
              <div className="lg:col-span-5 hidden sm:flex justify-end">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeSlide.id}
                    initial={{ opacity: 0, x: 24, scale: 0.96 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, x: -16, scale: 0.96 }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                    className="w-full max-w-md"
                  >
                    <div className="rounded-2xl bg-zinc-900/75 backdrop-blur-md border border-white/15 p-4 sm:p-5 shadow-2xl space-y-4">
                      <motion.div
                        animate={{ y: [0, -10, 0] }}
                        transition={{
                          duration: 4.6,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                        whileHover={{ scale: 1.03, rotate: -1 }}
                        className="aspect-4/3 rounded-xl overflow-hidden bg-zinc-950 border border-white/10 relative"
                      >
                        <SafeImage
                          src={
                            featuredMatchForSlide?.imageUrl || activeSlide.spotlightImage
                          }
                          alt={
                            featuredMatchForSlide?.title ||
                            tr(activeSlide.spotlightTitleBn, activeSlide.spotlightTitleEn)
                          }
                          darkFallback
                          className="w-full h-full object-cover"
                        />
                      </motion.div>

                      <div className="flex items-end justify-between gap-4 pt-1">
                        <div className="min-w-0">
                          <p className="text-[11px] uppercase tracking-wider text-zinc-400 truncate">
                            {featuredMatchForSlide
                              ? `${featuredMatchForSlide.gender} · ${featuredMatchForSlide.category}`
                              : tr(activeSlide.spotlightMetaBn, activeSlide.spotlightMetaEn)}
                          </p>
                          <h2 className="font-display text-base sm:text-lg font-semibold text-white truncate mt-0.5">
                            {featuredMatchForSlide
                              ? featuredMatchForSlide.title
                              : tr(activeSlide.spotlightTitleBn, activeSlide.spotlightTitleEn)}
                          </h2>
                          {featuredMatchForSlide && (
                            <p className="font-mono text-sm font-semibold text-zinc-200 tabular-nums mt-0.5">
                              {formatBDT(featuredMatchForSlide.minRetailPrice)}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (featuredMatchForSlide) {
                              onSelectProduct(featuredMatchForSlide.slug);
                            } else {
                              applyShowcaseFilter(
                                activeSlide.filterGender,
                                activeSlide.filterCategory
                              );
                            }
                          }}
                          className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#a50d25] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {featuredMatchForSlide
                            ? tr('দেখুন', 'View Pair')
                            : tr('কালেকশন', 'Browse')}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Bottom Hero Carousel Navigation Bar */}
          <div className="relative z-10 border-t border-white/15 bg-black/45 backdrop-blur-xs">
            <div className="w-[92%] sm:w-[85%] mx-auto py-3 sm:py-4 flex items-center justify-between gap-4">
              {/* Mobile: compact slide count only (no scrollable tabs) */}
              <div className="md:hidden text-xs font-mono tabular-nums text-zinc-300">
                0{activeSlideIndex + 1} / 0{HERO_SLIDES.length}
              </div>

              {/* Desktop / Tablet: clean slide tabs without horizontal scrollbars */}
              <div className="hidden md:flex items-center gap-6">
                {HERO_SLIDES.map((slide, idx) => {
                  const isActive = idx === activeSlideIndex;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => setActiveSlideIndex(idx)}
                      className={`group text-left py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8102E] rounded ${
                        isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-sm font-medium">
                        <span className="font-mono text-[11px] tabular-nums opacity-75">
                          0{idx + 1}
                        </span>
                        <span>{tr(slide.tabLabelBn, slide.tabLabelEn)}</span>
                      </span>
                      <span className="block h-0.5 mt-1.5 bg-white/15 rounded-full overflow-hidden">
                        {isActive && (
                          <motion.span
                            layoutId="hero-slide-bar"
                            className="block h-full w-full bg-[#C8102E]"
                            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                          />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setActiveSlideIndex(
                      (prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length
                    )
                  }
                  aria-label={tr('আগের স্লাইড', 'Previous slide')}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length)
                  }
                  aria-label={tr('পরের স্লাইড', 'Next slide')}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('categories')}
                  aria-label={tr('নিচে স্ক্রল করুন', 'Scroll down')}
                  className="hidden md:inline-flex min-h-[40px] px-3 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
                >
                  <span>{tr('নিচে দেখুন', 'Explore')}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Animated Signature Categories & Silhouettes (85% Container) */}
        <section
          id="categories"
          className="w-[92%] sm:w-[85%] mx-auto space-y-6 sm:space-y-8"
        >
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-3"
          >
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                {tr('ক্যাটাগরি অনুযায়ী বাছাই', 'Shop By Silhouette')}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 mt-1">
                {tr('সিগনেচার লাইনআপ', 'Signature Footwear Lines')}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-500 max-w-md">
              {tr(
                'যেকোনো ক্যাটাগরিতে ক্লিক করে সরাসরি কালেকশন ফিল্টার করুন।',
                'Select any silhouette below to jump straight to available pairs.'
              )}
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {SHOWCASE_CATEGORIES.map((cat, idx) => {
              const count = getCategoryCount(cat.gender, cat.category);
              return (
                <motion.button
                  key={cat.id}
                  type="button"
                  initial={{ opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.45,
                    delay: idx * 0.08,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={{ y: -4 }}
                  onClick={() => applyShowcaseFilter(cat.gender, cat.category)}
                  className="group text-left bg-white rounded-2xl border border-zinc-200 overflow-hidden transition-shadow duration-200 hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8102E]"
                >
                  <div className="aspect-4/3 bg-[#F4F4F5] overflow-hidden relative">
                    <SafeImage
                      src={cat.image}
                      alt={tr(cat.titleBn, cat.titleEn)}
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  </div>
                  <div className="p-4 sm:p-5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                      <span>{tr(cat.subtitleBn, cat.subtitleEn)}</span>
                      <span className="font-mono tabular-nums">
                        {count > 0 ? `${count}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-base font-semibold text-zinc-900 group-hover:text-[#C8102E] transition-colors">
                        {tr(cat.titleBn, cat.titleEn)}
                      </h3>
                      <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#C8102E] group-hover:translate-x-0.5 transition-all shrink-0" />
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Section 3: Featured Footwear Collection Grid (85% Container) */}
        <section id="collection" className="w-[92%] sm:w-[85%] mx-auto space-y-6 sm:space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-zinc-200 pb-5 sm:pb-6">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                {tr('বাছাইকৃত ফুটওয়্যার', 'Curated Footwear')}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 mt-1">
                {tr('সিজন কালেকশন', 'Season Collection')}
              </h2>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
              {/* Gender Segmented Control */}
              <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 bg-zinc-100 rounded-xl border border-zinc-200">
                {(['ALL', 'MEN', 'WOMEN', 'KIDS'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGenderFilter(g)}
                    className={`min-h-[38px] sm:min-h-[34px] px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      genderFilter === g
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {genderLabel(g)}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2.5 sm:gap-3">
                {/* Category Select */}
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label={tr('ধরন অনুযায়ী ফিল্টার', 'Filter by category')}
                  className="min-h-[44px] sm:min-h-[38px] flex-1 sm:flex-none px-3 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c === 'ALL' ? tr('সব ক্যাটাগরি', 'All Categories') : c}
                    </option>
                  ))}
                </select>

                {/* Search */}
                <div className="relative flex-1 sm:flex-none">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={tr('জুতা বা SKU খুঁজুন...', 'Search shoes or SKU...')}
                    className="min-h-[44px] sm:min-h-[38px] pl-9 pr-3 py-2 text-xs bg-white border border-zinc-200 rounded-xl w-full sm:w-56 focus:outline-none focus:border-zinc-900"
                  />
                </div>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-7">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-xl border border-zinc-200 bg-white p-4 space-y-4 animate-pulse"
                >
                  <div className="aspect-4/3 bg-zinc-100 rounded-lg" />
                  <div className="h-4 bg-zinc-100 rounded w-1/3" />
                  <div className="h-5 bg-zinc-100 rounded w-2/3" />
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-16 text-center bg-white rounded-xl border border-zinc-200 px-4">
              {activeProducts.length > 0 ? (
                <>
                  <p className="text-base font-medium text-zinc-900">
                    {tr('আপনার ফিল্টার অনুযায়ী কোনো জুতা পাওয়া যায়নি', 'No footwear matched your filter')}
                  </p>
                  <p className="text-sm text-zinc-500 mt-1">
                    {tr('সার্চ মুছে অথবা ক্যাটাগরি পরিবর্তন করে আবার দেখুন।', 'Try clearing your search or switching categories.')}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-base font-medium text-zinc-900">
                    {tr('অনলাইন শপে এখনো কোনো পণ্য পাবলিশ করা হয়নি', 'No products allocated to the online shop yet')}
                  </p>
                  <p className="text-sm text-zinc-500 mt-1">
                    {tr(
                      'অ্যাডমিন প্যানেলের "শপ পেজ" থেকে সাইজ ও পরিমাণ সিলেক্ট করলে এখানে পণ্য দেখা যাবে।',
                      'Products and sizes selected from the Admin Shop Page will appear here.'
                    )}
                  </p>
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-7">
              {filteredProducts.map((product, idx) => (
                <motion.a
                  key={product.id}
                  href={`/product/${encodeURIComponent(product.slug)}`}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{
                    duration: 0.38,
                    delay: Math.min(idx * 0.05, 0.25),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={{ y: -3 }}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onSelectProduct(product.slug);
                    }
                  }}
                  className="group block text-left bg-white rounded-xl border border-zinc-200 overflow-hidden transition-shadow duration-200 hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8102E]"
                >
                  <div className="aspect-4/3 bg-[#F4F4F5] overflow-hidden relative">
                    <SafeImage
                      src={product.imageUrl}
                      alt={product.title}
                      className="w-full h-full object-cover transition-transform duration-400 ease-out group-hover:scale-105"
                    />
                  </div>
                  <div className="p-4 sm:p-5 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs text-zinc-500 uppercase tracking-wide">
                      <span>{product.gender}</span>
                      <span aria-hidden="true">·</span>
                      <span>{product.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {product.totalShopAvailable > 0
                          ? tr(`${product.totalShopAvailable} জোড়া স্টকে`, `${product.totalShopAvailable} in stock`)
                          : tr('স্টক শেষ', 'Out of stock')}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-zinc-900 leading-snug">
                      {product.title}
                    </h3>
                    <div className="pt-1 flex items-baseline justify-between">
                      <span className="font-mono text-base font-semibold text-zinc-900 tabular-nums">
                        {formatBDT(product.minRetailPrice)}
                      </span>
                      <span className="text-xs font-medium text-[#C8102E] group-hover:underline">
                        {tr('বিস্তারিত দেখুন', 'View Details')}
                      </span>
                    </div>
                  </div>
                </motion.a>
              ))}
            </div>
          )}
        </section>

        {/* Section 4: Animated Craftsmanship & B2B Wholesale Split (85% Container) */}
        <section className="w-[92%] sm:w-[85%] mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="bg-zinc-900 dark:bg-[#141418] border border-zinc-800 text-white rounded-2xl p-6 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
          >
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-medium uppercase tracking-widest text-zinc-400">
                {tr('B2B ডিস্ট্রিবিউশন ও খুচরা বিক্রয়', 'B2B Distribution & Retail Integrity')}
              </p>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold leading-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                {tr(
                  'খুচরা ক্রেতা এবং পাইকারি ব্যবসায়ী—উভয়ের জন্য নির্মিত।',
                  'Built for Individual Shoppers and Bulk Stockists Alike.'
                )}
              </h2>
              <p className="text-sm text-zinc-300 leading-relaxed max-w-xl">
                {tr(
                  'খুচরা ক্রেতারা সারা বাংলাদেশে হোম ডেলিভারিতে এক জোড়া জুতা অর্ডার করতে পারেন। আর অনুমোদিত হোলসেল পার্টনাররা পান সরাসরি কারখানা মূল্যে সাইজ-ম্যাট্রিক্স অর্ডার ও তাৎক্ষণিক PDF ক্যাশ মেমো।',
                  'Retail customers order single pairs with doorstep delivery across Bangladesh. Verified wholesalers access direct factory-tier pricing, size-matrix bulk ordering, and automatic official PDF cash memos upon completion.'
                )}
              </p>
              {isWholesalePortalVisible && (
                <div className="pt-2">
                  <a
                    href="/wholesale"
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        onNavigateWholesale();
                      }
                    }}
                    className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#a50d25] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {tr('হোলসেল অ্যাকাউন্ট খুলুন', 'Join Wholesale Program')}
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  icon: ShieldCheck,
                  titleBn: 'লাইভ স্টক সিঙ্ক',
                  titleEn: 'Live Stock Sync',
                  descBn:
                    'প্রতিটি খুচরা ও পাইকারি অর্ডার রিয়েল-টাইমে মূল ইনভেন্টরি থেকে স্টক হিসাব করে—ভুল বিক্রির কোনো সুযোগ নেই।',
                  descEn:
                    'Every retail pair and wholesale carton reserves and deducts from a single live warehouse ledger—zero overselling.',
                },
                {
                  icon: Check,
                  titleBn: 'তাৎক্ষণিক অটো মেমো',
                  titleEn: 'Instant Auto Memo',
                  descBn:
                    'অর্ডার সম্পন্ন হওয়ার সাথে সাথে স্থায়ী ডিজিটাল ক্যাশ মেমো তৈরি হয়, যা যেকোনো সময় PDF হিসেবে ডাউনলোড করা যায়।',
                  descEn:
                    'Completed orders immediately lock a permanent cash memo you can view or download as a formatted PDF anytime.',
                },
                {
                  icon: Layers,
                  titleBn: 'খাঁটি উপাদান ও ফিনিশিং',
                  titleEn: 'Select Materials & Finish',
                  descBn:
                    'হ্যান্ড-ফিনিশড ফুল-গ্রেইন চামড়া, নমনীয় সোল এবং শক্তিশালী স্টিচিংয়ে তৈরি টেকসই জুতা।',
                  descEn:
                    'Crafted from full-grain leather, supple suede, and high-resilience soles inspected pair by pair before dispatch.',
                },
                {
                  icon: Truck,
                  titleBn: 'দ্রুত ডেলিভারি ও ট্র্যাকিং',
                  titleEn: 'Nationwide Dispatch',
                  descBn:
                    'সারা দেশে খুচরা হোম ডেলিভারি এবং পাইকারি কার্টনের নির্ভরযোগ্য পরিবহন সুবিধা।',
                  descEn:
                    'Reliable doorstep courier delivery for single pairs and dedicated transport coordination for wholesale cartons.',
                },
              ].map((feature, idx) => {
                const Icon = feature.icon;
                return (
                  <motion.div
                    key={feature.titleEn}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{
                      duration: 0.4,
                      delay: idx * 0.08,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    whileHover={{ y: -3 }}
                    className="bg-white/5 border border-white/10 rounded-xl p-5 space-y-2 transition-colors hover:bg-white/[0.08]"
                  >
                    <Icon className="w-5 h-5 text-[#C8102E]" />
                    <h3 className="font-display font-semibold text-base text-white">
                      {tr(feature.titleBn, feature.titleEn)}
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      {tr(feature.descBn, feature.descEn)}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        </section>

        {/* Section 5: Animated Interactive How To Order Process (85% Container) */}
        <section
          id="how-to-order"
          onMouseEnter={() => setOrderFlowPaused(true)}
          onMouseLeave={() => setOrderFlowPaused(false)}
          className="w-[92%] sm:w-[85%] mx-auto space-y-6 sm:space-y-8"
        >
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-zinc-200 pb-5"
          >
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#C8102E]">
                {tr('সহজ অর্ডার নির্দেশিকা', 'Simple Ordering Guide')}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 mt-1">
                {tr('কিভাবে অর্ডার করবেন', 'How to Place an Order')}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-500 max-w-md">
              {tr(
                'যেকোনো ধাপে ক্লিক করে দেখুন—মাত্র ৪ ধাপেই খুচরা বা হোলসেল অর্ডার সম্পন্ন হয়।',
                'Click any step below—complete retail or wholesale orders in four clear steps.'
              )}
            </p>
          </motion.div>

          {/* Animated Step Progress Connector (Desktop) */}
          <div className="hidden lg:block px-10 pt-1">
            <div className="relative h-1 bg-zinc-200 rounded-full overflow-hidden">
              <motion.div
                className="h-full w-full bg-[#C8102E] origin-left"
                animate={{ scaleX: (activeOrderStep + 1) / 4 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {[
              {
                step: '01',
                icon: ShoppingBag,
                titleBn: 'পণ্য ও সাইজ বাছাই',
                titleEn: 'Select Shoe & Size',
                descBn:
                  'কালেকশন থেকে পছন্দের জুতায় ক্লিক করে প্রাপ্য সাইজ (৩৮–৪৫) ও পরিমাণ বেছে নিন।',
                descEn:
                  'Open any pair from the collection, verify live stock, and choose your exact EU size and quantity.',
              },
              {
                step: '02',
                icon: MapPin,
                titleBn: 'ব্যাগে যোগ ও ঠিকানা',
                titleEn: 'Add to Bag & Address',
                descBn:
                  'ব্যাগে যোগ করে আপনার নাম, সচল মোবাইল নম্বর ও সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।',
                descEn:
                  'Review items in your shopping bag and enter your name, active phone number, and delivery address.',
              },
              {
                step: '03',
                icon: PackageCheck,
                titleBn: 'অর্ডার কনফার্ম করুন',
                titleEn: 'Confirm Order',
                descBn:
                  'ক্যাশ অন ডেলিভারি বা পেমেন্ট মাধ্যম বেছে কনফার্ম করলে সাথে সাথেই অর্ডার নম্বর পাবেন।',
                descEn:
                  'Submit with Cash on Delivery or preferred method to lock warehouse stock and receive an order ID.',
              },
              {
                step: '04',
                icon: FileText,
                titleBn: 'মেমো ও ট্র্যাকিং',
                titleEn: 'Track & Official Memo',
                descBn:
                  '“আমার অর্ডার” পেজ থেকে ডেলিভারি অবস্থা দেখুন এবং অফিসিয়াল PDF ক্যাশ মেমো ডাউনলোড করুন।',
                descEn:
                  'Follow shipment progress under My Orders and download your formatted official PDF cash memo anytime.',
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              const isActive = activeOrderStep === idx;
              return (
                <motion.button
                  key={item.step}
                  type="button"
                  onClick={() => setActiveOrderStep(idx)}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.45,
                    delay: idx * 0.08,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  animate={{ y: isActive ? -4 : 0 }}
                  whileHover={{ y: -4 }}
                  className={`text-left rounded-2xl border p-5 sm:p-6 flex flex-col justify-between gap-4 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8102E] ${
                    isActive
                      ? 'bg-white border-[#C8102E] shadow-md'
                      : 'bg-white border-zinc-200 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums transition-colors ${
                        isActive ? 'text-[#C8102E]' : 'text-zinc-400'
                      }`}
                    >
                      {item.step}
                    </span>
                    <motion.div
                      animate={
                        isActive
                          ? { scale: [1, 1.12, 1], rotate: [0, -6, 6, 0] }
                          : { scale: 1, rotate: 0 }
                      }
                      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                      className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                        isActive
                          ? 'bg-[#C8102E] text-white'
                          : 'bg-zinc-100 text-[#C8102E]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </motion.div>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-base font-semibold text-zinc-900">
                      {tr(item.titleBn, item.titleEn)}
                    </h3>
                    <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                      {tr(item.descBn, item.descEn)}
                    </p>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Animated Live Step Visual Strip */}
          <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-4 sm:p-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeOrderStep}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                {activeOrderStep === 0 && (
                  <>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#C8102E] uppercase tracking-wider">
                        {tr('ধাপ ০১ · সাইজ ও স্টক যাচাই', 'Step 01 · Size & Stock Check')}
                      </p>
                      <p className="text-sm font-medium text-zinc-800">
                        {tr(
                          'প্রতিটি পণ্যের পেজে আপনার পায়ের মাপ অনুযায়ী সঠিক সাইজ এবং সরাসরি স্টক দেখতে পাবেন।',
                          'View real-time pair availability per EU size directly on every product page.'
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono text-xs tabular-nums">
                      {['39', '40', '41', '42', '43'].map((sz) => (
                        <span
                          key={sz}
                          className={`w-10 h-10 rounded-lg border flex items-center justify-center font-semibold ${
                            sz === '41'
                              ? 'bg-[#C8102E] text-white border-[#C8102E]'
                              : 'bg-white text-zinc-700 border-zinc-200'
                          }`}
                        >
                          {sz}
                        </span>
                      ))}
                    </div>
                  </>
                )}

                {activeOrderStep === 1 && (
                  <>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#C8102E] uppercase tracking-wider">
                        {tr('ধাপ ০২ · ব্যাগ ও ডেলিভারি তথ্য', 'Step 02 · Bag & Delivery Info')}
                      </p>
                      <p className="text-sm font-medium text-zinc-800">
                        {tr(
                          'নাম, মোবাইল নম্বর ও ঠিকানা লিখলেই ঢাকা বা ঢাকার বাইরের ডেলিভারি চার্জ স্বয়ংক্রিয়ভাবে দেখাবে।',
                          'Enter your contact and address in the slide-out bag to see instant courier charges.'
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-xl px-4 py-2.5 shrink-0">
                      <MapPin className="w-4 h-4 text-[#C8102E]" />
                      <span>{tr('ঢাকা ও সারা বাংলাদেশে হোম ডেলিভারি', 'Dhaka & Nationwide Delivery')}</span>
                    </div>
                  </>
                )}

                {activeOrderStep === 2 && (
                  <>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#C8102E] uppercase tracking-wider">
                        {tr('ধাপ ০৩ · তাৎক্ষণিক অর্ডার নম্বর', 'Step 03 · Instant Order Confirmation')}
                      </p>
                      <p className="text-sm font-medium text-zinc-800">
                        {tr(
                          'অর্ডার সাবমিট হওয়ার সাথে সাথেই স্টক রিজার্ভ হয়ে ইউনিক অর্ডার নম্বর জেনারেট হয়।',
                          'Stock reserves automatically upon submission and generates your unique order reference.'
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 shrink-0">
                      <Check className="w-4 h-4" />
                      <span className="font-mono tabular-nums">
                        {tr('অর্ডার নিশ্চিত · ক্যাশ অন ডেলিভারি', 'Confirmed · Cash on Delivery')}
                      </span>
                    </div>
                  </>
                )}

                {activeOrderStep === 3 && (
                  <>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#C8102E] uppercase tracking-wider">
                        {tr('ধাপ ০৪ · লাইভ ট্র্যাকিং ও PDF মেমো', 'Step 04 · Tracking & PDF Memo')}
                      </p>
                      <p className="text-sm font-medium text-zinc-800">
                        {tr(
                          '“আমার অর্ডার” থেকে অর্ডারের বর্তমান অবস্থা দেখুন এবং অফিসিয়াল ক্যাশ মেমো ডাউনলোড করুন।',
                          'Monitor fulfillment status in My Orders and save your formatted PDF cash memo anytime.'
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 text-xs font-semibold text-zinc-900 bg-white border border-zinc-200 rounded-xl px-4 py-2.5 shrink-0">
                      <FileText className="w-4 h-4 text-[#C8102E]" />
                      <span>{tr('অফিসিয়াল PDF ক্যাশ মেমো প্রস্তুত', 'Official PDF Cash Memo Ready')}</span>
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        {/* Section 6: Animated Delivery, COD & Exchange Guarantee (85% Container) */}
        <section
          id="delivery-policy"
          className="w-[92%] sm:w-[85%] mx-auto space-y-6 sm:space-y-8"
        >
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-zinc-200 pb-5"
          >
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                {tr('ডেলিভারি ও বিক্রয়োত্তর সেবা', 'Fulfillment & Customer Promise')}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 mt-1">
                {tr('কিভাবে আমরা ডেলিভারি করি', 'How We Deliver Across Bangladesh')}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-500 max-w-md">
              {tr(
                'নিরাপদ প্যাকেজিংয়ে দ্রুত হোম ডেলিভারি ও নিশ্চিন্ত সাইজ পরিবর্তনের সুবিধা।',
                'Protected box packaging, transparent courier fees, and hassle-free size exchanges.'
              )}
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {[
              {
                kind: 'truck' as const,
                icon: Truck,
                metaBn: 'ঢাকা ২৪–৪৮ ঘণ্টা · সারা দেশ ২–৪ দিন',
                metaEn: 'Dhaka 24–48h · Nationwide 2–4 Days',
                titleBn: 'দ্রুত হোম ও কুরিয়ার ডেলিভারি',
                titleEn: 'Fast Doorstep & Transport Dispatch',
                descBn:
                  'অর্ডার কনফার্মের পর আমাদের ওয়্যারহাউস থেকে কোয়ালিটি চেক করে শক্ত বক্সে পার্সেল পাঠানো হয়। হোলসেল পার্টনারদের জন্য নির্ধারিত ট্রান্সপোর্ট বুকিংও করা হয়।',
                descEn:
                  'Each pair passes quality inspection before sealed box dispatch. Wholesale partners also receive direct transport & carton booking.',
              },
              {
                kind: 'shield' as const,
                icon: ShieldCheck,
                metaBn: 'কোনো অগ্রিম ছাড়াই · ক্যাশ অন ডেলিভারি',
                metaEn: 'Zero Prepayment · Cash on Delivery',
                titleBn: 'জুতা যাচাই করে পেমেন্ট সুবিধা',
                titleEn: 'Inspect Before Payment',
                descBn:
                  'ডেলিভারি ম্যানের সামনে প্যাকেট খুলে জুতার রং, চামড়া ও সাইজ মিলিয়ে দেখে তারপর নগদ মূল্য পরিশোধ করতে পারবেন।',
                descEn:
                  'Check leather finish, stitching, and fit right upon arrival before settling your Cash on Delivery balance.',
              },
              {
                kind: 'exchange' as const,
                icon: RefreshCw,
                metaBn: '৭ দিনের মধ্যে · সহজ সাইজ পরিবর্তন',
                metaEn: 'Within 7 Days · Easy Size Swap',
                titleBn: 'সহজ সাইজ এক্সচেঞ্জ গ্যারান্টি',
                titleEn: '7-Day Hassle-Free Size Exchange',
                descBn:
                  'পায়ের সাথে সাইজ কিছুটা ছোট বা বড় হলে অব্যবহৃত ও অরিজিনাল বক্সসহ ৭ দিনের মধ্যে স্টকে থাকা অন্য সাইজে বদলে নেওয়ার সুযোগ রয়েছে।',
                descEn:
                  'Need a half-step up or down? Unworn pairs in original packaging qualify for rapid size replacement within 7 days.',
              },
            ].map((policy, idx) => {
              const Icon = policy.icon;
              return (
                <motion.div
                  key={policy.titleEn}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.45,
                    delay: idx * 0.1,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  whileHover={{ y: -4 }}
                  className="bg-zinc-50 rounded-2xl border border-zinc-200 p-6 space-y-3 transition-shadow duration-200 hover:shadow-md"
                >
                  <div className="w-11 h-11 rounded-xl bg-white border border-zinc-200 flex items-center justify-center overflow-hidden">
                    <motion.div
                      animate={
                        policy.kind === 'truck'
                          ? { x: [-3, 3, -3] }
                          : policy.kind === 'shield'
                            ? { scale: [1, 1.1, 1] }
                            : { rotate: 360 }
                      }
                      transition={
                        policy.kind === 'exchange'
                          ? { duration: 7, repeat: Infinity, ease: 'linear' }
                          : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
                      }
                    >
                      <Icon className="w-5 h-5 text-[#C8102E]" />
                    </motion.div>
                  </div>
                  <p className="text-xs font-medium text-zinc-500">
                    {tr(policy.metaBn, policy.metaEn)}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-zinc-900">
                    {tr(policy.titleBn, policy.titleEn)}
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                    {tr(policy.descBn, policy.descEn)}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Clean Footer (85% Container) */}
        <footer className="w-[92%] sm:w-[85%] mx-auto pt-8 border-t border-zinc-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex flex-wrap items-center gap-2.5">
            {shopSettings.logoUrl && (
              <img
                src={shopSettings.logoUrl}
                alt={shopSettings.shopName}
                className="w-6 h-6 rounded object-contain border border-zinc-200 bg-white shrink-0"
              />
            )}
            <span className="font-display font-bold text-zinc-900 text-sm">
              {shopSettings.shopName}
            </span>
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
            {shopSettings.phone && (
              <>
                <span aria-hidden="true">·</span>
                <span>{shopSettings.phone}</span>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            {onNavigateAbout && (
              <a
                href="/about"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    onNavigateAbout();
                  }
                }}
                className="min-h-[44px] sm:min-h-0 flex items-center hover:text-zinc-900 cursor-pointer"
              >
                {tr('আমাদের সম্পর্কে', 'About Us')}
              </a>
            )}
            {canAccessWholesale && (
              <a
                href="/wholesale"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    onNavigateWholesale();
                  }
                }}
                className="min-h-[44px] sm:min-h-0 flex items-center hover:text-zinc-900 cursor-pointer"
              >
                {tr('হোলসেল B2B পোর্টাল', 'Wholesale B2B Portal')}
              </a>
            )}
            {shopSettings.email && <span>{shopSettings.email}</span>}
            <span>
              © {new Date().getFullYear()} {shopSettings.shopName}
            </span>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
