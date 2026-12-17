import { ArrowLeft, Check, Minus, Plus, ShieldCheck, Truck, ZoomIn } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useShopSettings } from '../context/ShopSettingsContext';
import { formatBDT } from '../lib/api';
import { RichTextContent } from './RichTextEditor';
import type { CartItem, Product, ShopDisplaySize } from '../types';

interface ProductDetailPageProps {
  product: Product;
  relatedProducts: Product[];
  cart?: CartItem[];
  onBackToShop: () => void;
  onSelectProduct: (slug: string) => void;
  onAddToCart: (item: CartItem) => void;
  onOpenBag: () => void;
  onNavigateWholesale: () => void;
}

export function ProductDetailPage({
  product,
  relatedProducts,
  cart = [],
  onBackToShop,
  onSelectProduct,
  onAddToCart,
  onOpenBag,
  onNavigateWholesale,
}: ProductDetailPageProps) {
  const { profile } = useAuth();
  const { tr } = usePreferences();
  const { shopSettings } = useShopSettings();
  const canAccessWholesale =
    shopSettings.pageVisibility?.wholesalePortal !== false &&
    (profile?.role === 'ADMIN' ||
      (profile?.role === 'WHOLESALER' && profile?.wholesalerStatus === 'APPROVED'));
  const shopVariants: ShopDisplaySize[] =
    product.shopDisplaySizes && product.shopDisplaySizes.length > 0
      ? product.shopDisplaySizes.filter((v) => v.shopAvailableQty > 0)
      : product.variants
          .filter((v) => v.shopAvailableQty > 0)
          .map((v) => ({
            variantId: v.id,
            size: v.size,
            color: v.color,
            sku: v.sku,
            retailPrice: v.retailPrice,
            wholesalePrice: v.wholesalePrice,
            minWholesaleQty: v.minWholesaleQty,
            qty: v.shopQty,
            shopAvailableQty: v.shopAvailableQty,
          }));
  const [selectedVariant, setSelectedVariant] = useState<ShopDisplaySize | null>(
    () => shopVariants[0] || null
  );
  const [qty, setQty] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const inBagQty = selectedVariant
    ? cart.find(
        (c) => c.variantId === selectedVariant.variantId && c.size === selectedVariant.size
      )?.quantity || 0
    : 0;
  const maxSelectableQty = selectedVariant
    ? Math.max(0, selectedVariant.shopAvailableQty - inBagQty)
    : 0;
  const remainingLiveStock = selectedVariant
    ? Math.max(0, maxSelectableQty - (maxSelectableQty > 0 ? qty : 0))
    : 0;

  // Interactive Square Magnifying Loupe State
  const imageBoxRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [isZoomed, setIsZoomed] = useState(false);
  const [lensState, setLensState] = useState<{
    cursorX: number;
    cursorY: number;
    bgWidth: number;
    bgHeight: number;
    bgPosX: number;
    bgPosY: number;
    lensSize: number;
  }>({
    cursorX: 0,
    cursorY: 0,
    bgWidth: 0,
    bgHeight: 0,
    bgPosX: 0,
    bgPosY: 0,
    lensSize: 164,
  });

  const ZOOM_LEVEL = 2.6;

  useEffect(() => {
    const list: ShopDisplaySize[] =
      product.shopDisplaySizes && product.shopDisplaySizes.length > 0
        ? product.shopDisplaySizes.filter((v) => v.shopAvailableQty > 0)
        : product.variants
            .filter((v) => v.shopAvailableQty > 0)
            .map((v) => ({
              variantId: v.id,
              size: v.size,
              color: v.color,
              sku: v.sku,
              retailPrice: v.retailPrice,
              wholesalePrice: v.wholesalePrice,
              minWholesaleQty: v.minWholesaleQty,
              qty: v.shopQty,
              shopAvailableQty: v.shopAvailableQty,
            }));
    setSelectedVariant(list[0] || null);
    setQty(1);
    setAddedFeedback(false);
    setIsZoomed(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product]);

  const updateLensAtPoint = (clientX: number, clientY: number) => {
    const box = imageBoxRef.current;
    const img = imgRef.current;
    if (!box || !img) return;

    const boxRect = box.getBoundingClientRect();
    const imgRect = img.getBoundingClientRect();

    // Compute exact rendered bitmap rectangle inside object-contain <img>
    const natW = img.naturalWidth || imgRect.width;
    const natH = img.naturalHeight || imgRect.height;
    const imgRatio = natW / Math.max(1, natH);
    const elemRatio = imgRect.width / Math.max(1, imgRect.height);

    let drawW = imgRect.width;
    let drawH = imgRect.height;
    let offsetLeft = 0;
    let offsetTop = 0;

    if (elemRatio > imgRatio) {
      drawH = imgRect.height;
      drawW = drawH * imgRatio;
      offsetLeft = (imgRect.width - drawW) / 2;
    } else {
      drawW = imgRect.width;
      drawH = drawW / imgRatio;
      offsetTop = (imgRect.height - drawH) / 2;
    }

    const bitmapLeft = imgRect.left + offsetLeft;
    const bitmapTop = imgRect.top + offsetTop;

    // Only magnify when pointer is within the rendered image bounds
    if (
      clientX < bitmapLeft ||
      clientX > bitmapLeft + drawW ||
      clientY < bitmapTop ||
      clientY > bitmapTop + drawH
    ) {
      setIsZoomed(false);
      return;
    }

    const lensSize = boxRect.width < 480 ? 124 : 164;
    const cursorX = clientX - boxRect.left;
    const cursorY = clientY - boxRect.top;
    const inBitmapX = clientX - bitmapLeft;
    const inBitmapY = clientY - bitmapTop;

    const bgWidth = drawW * ZOOM_LEVEL;
    const bgHeight = drawH * ZOOM_LEVEL;
    const bgPosX = lensSize / 2 - inBitmapX * ZOOM_LEVEL;
    const bgPosY = lensSize / 2 - inBitmapY * ZOOM_LEVEL;

    setLensState({
      cursorX,
      cursorY,
      bgWidth,
      bgHeight,
      bgPosX,
      bgPosY,
      lensSize,
    });
    setIsZoomed(true);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    updateLensAtPoint(e.clientX, e.clientY);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length > 0) {
      updateLensAtPoint(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  const handleAdd = () => {
    if (!selectedVariant || maxSelectableQty < 1) return;
    const clampedQty = Math.max(1, Math.min(maxSelectableQty, qty));
    onAddToCart({
      cartKey: `${selectedVariant.variantId}::${selectedVariant.size}`,
      variantId: selectedVariant.variantId,
      productId: product.id,
      productTitle: product.title,
      imageUrl: product.imageUrl,
      sku: selectedVariant.sku,
      size: selectedVariant.size,
      color: selectedVariant.color,
      unitPrice: selectedVariant.retailPrice,
      quantity: clampedQty,
      maxAvailable: selectedVariant.shopAvailableQty,
    });
    setQty(1);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2000);
  };

  return (
    <div className="w-[92%] sm:w-[85%] mx-auto py-5 sm:py-8 pb-16 space-y-12 sm:space-y-16">
      {/* Breadcrumb & Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 sm:pb-4">
        <a
          href="/"
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              onBackToShop();
            }
          }}
          className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-zinc-700 hover:text-zinc-900 cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          {tr('কালেকশনে ফিরে যান', 'Back to Collection')}
        </a>

        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs text-zinc-500"
        >
          <a
            href="/"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                onBackToShop();
              }
            }}
            className="hover:text-zinc-900 cursor-pointer"
          >
            {tr('শপ', 'Shop')}
          </a>
          <span aria-hidden="true">/</span>
          <span>{product.gender}</span>
          <span aria-hidden="true">/</span>
          <span>{product.category}</span>
          <span aria-hidden="true">/</span>
          <span className="text-zinc-900 font-medium truncate max-w-[160px] sm:max-w-xs">
            {product.title}
          </span>
        </nav>
      </div>

      {/* Main 2-Column Contiguous PDP Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10 lg:gap-12 items-start">
        {/* Left Column: Square Magnifying Showcase + Craftsmanship Details */}
        <div className="lg:col-span-7 space-y-4 sm:space-y-6">
          <div
            ref={imageBoxRef}
            onMouseEnter={(e) => updateLensAtPoint(e.clientX, e.clientY)}
            onMouseLeave={() => setIsZoomed(false)}
            onMouseMove={handleMouseMove}
            onTouchStart={handleTouchMove}
            onTouchMove={handleTouchMove}
            onTouchEnd={() => setIsZoomed(false)}
            className="relative bg-[#F4F4F5] rounded-2xl border border-zinc-200 aspect-4/3 overflow-hidden flex items-center justify-center p-4 sm:p-10 select-none cursor-crosshair"
          >
            <img
              ref={imgRef}
              src={product.imageUrl}
              alt={product.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain pointer-events-none"
            />

            {/* Square Magnifying Lens Overlay */}
            {isZoomed && lensState.bgWidth > 0 && (
              <div
                aria-hidden="true"
                style={{
                  width: `${lensState.lensSize}px`,
                  height: `${lensState.lensSize}px`,
                  left: `${lensState.cursorX}px`,
                  top: `${lensState.cursorY}px`,
                  backgroundColor: '#F4F4F5',
                  backgroundImage: `url("${product.imageUrl}")`,
                  backgroundRepeat: 'no-repeat',
                  backgroundSize: `${lensState.bgWidth}px ${lensState.bgHeight}px`,
                  backgroundPosition: `${lensState.bgPosX}px ${lensState.bgPosY}px`,
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 border border-zinc-400/80 shadow-xl ring-1 ring-white/80 z-20"
              />
            )}

            {/* Subtle Hover Hint */}
            <div className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 bg-white/95 backdrop-blur-xs border border-zinc-200 rounded-lg text-[11px] font-medium text-zinc-700 z-10">
              <ZoomIn className="w-3.5 h-3.5 text-[#C8102E]" />
              <span>
                {isZoomed
                  ? tr('জুম (২.৬x)', 'Magnifying (2.6x)')
                  : tr('মাউস রেখে জুম করুন', 'Hover to Magnify')}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white border border-zinc-200 rounded-xl p-3.5 sm:p-4">
              <p className="text-xs text-zinc-500">{tr('ব্র্যান্ড', 'Brand')}</p>
              <p className="font-display text-sm font-semibold text-zinc-900 mt-1">
                {product.brand}
              </p>
            </div>
            <div className="bg-white border border-zinc-200 rounded-xl p-3.5 sm:p-4">
              <p className="text-xs text-zinc-500">{tr('ক্যাটাগরি', 'Category')}</p>
              <p className="font-display text-sm font-semibold text-zinc-900 mt-1">
                {product.gender} · {product.category}
              </p>
            </div>
            <div className="bg-white border border-zinc-200 rounded-xl p-3.5 sm:p-4">
              <p className="text-xs text-zinc-500">{tr('রং', 'Selected Color')}</p>
              <p className="font-display text-sm font-semibold text-zinc-900 mt-1">
                {selectedVariant?.color || tr('স্ট্যান্ডার্ড', 'Standard')}
              </p>
            </div>
            <div className="bg-white border border-zinc-200 rounded-xl p-3.5 sm:p-4">
              <p className="text-xs text-zinc-500">{tr('মোট স্টক', 'Total Stock')}</p>
              <p className="font-mono text-sm font-semibold text-zinc-900 tabular-nums mt-1">
                {product.totalShopAvailable} {tr('জোড়া', 'pairs')}
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Sticky Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-zinc-200 rounded-2xl p-5 sm:p-8 space-y-5 sm:space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs uppercase tracking-wider text-zinc-500">
              <span>{product.gender}</span>
              <span aria-hidden="true">·</span>
              <span>{product.category}</span>
              {selectedVariant && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{selectedVariant.sku}</span>
                </>
              )}
            </div>
            <h1
              className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {product.title}
            </h1>
          </div>

          <div className="pb-4 sm:pb-5 border-b border-zinc-200 flex items-baseline justify-between gap-4">
            <div>
              <span className="font-mono text-2xl sm:text-3xl font-bold text-zinc-900 tabular-nums">
                {formatBDT(selectedVariant?.retailPrice ?? product.minRetailPrice)}
              </span>
              {canAccessWholesale && (
                <p className="text-xs text-zinc-500 mt-1">
                  {tr('পাইকারি মূল্য:', 'Wholesale rate:')}{' '}
                  <span className="font-mono font-semibold text-zinc-800">
                    {formatBDT(
                      selectedVariant?.wholesalePrice ?? product.minWholesalePrice
                    )}
                  </span>{' '}
                  ({tr('সর্বনিম্ন', 'Min')} {selectedVariant?.minWholesaleQty ?? 6}{' '}
                  {tr('জোড়া', 'pairs')})
                </p>
              )}
            </div>
            {canAccessWholesale && (
              <a
                href="/wholesale"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    onNavigateWholesale();
                  }
                }}
                className="min-h-[44px] flex items-center text-xs font-semibold text-[#C8102E] hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                {tr('পাইকারি অর্ডার', 'Order Bulk')}
              </a>
            )}
          </div>

          <RichTextContent
            html={product.description}
            className="text-sm text-zinc-600 leading-relaxed space-y-1.5"
          />

          {/* Size Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-900">
                {tr('সাইজ নির্বাচন করুন', 'Select Size')}
                {selectedVariant?.color ? ` (${selectedVariant.color})` : ''}
              </span>
              <span className="font-mono tabular-nums text-zinc-600">
                {selectedVariant
                  ? maxSelectableQty > 0
                    ? tr(
                        `${remainingLiveStock} জোড়া স্টকে আছে`,
                        `${remainingLiveStock} pairs in stock`
                      )
                    : inBagQty > 0
                    ? tr('সবগুলো ব্যাগে যোগ হয়েছে (স্টক ০)', 'All in bag (0 left)')
                    : tr('স্টক শেষ', 'Out of stock')
                  : tr('শপ স্টক নেই', 'Not in shop stock')}
              </span>
            </div>
            {shopVariants.length === 0 ? (
              <div className="p-3.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs text-zinc-500">
                {tr(
                  'অনলাইন শপে এই পণ্যের কোনো সাইজ বর্তমানে উপলব্ধ নেই। হোলসেল অর্ডারের জন্য পাইকারি পেজ দেখুন।',
                  'No sizes are currently allocated for online retail shop. Check Wholesale for bulk stock.'
                )}
              </div>
            ) : (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 sm:gap-2.5">
                {shopVariants.map((v) => {
                  const active =
                    selectedVariant?.variantId === v.variantId &&
                    selectedVariant?.size === v.size;
                  const out = v.shopAvailableQty <= 0;
                  return (
                    <button
                      key={`${v.variantId}-${v.size}`}
                      type="button"
                      disabled={out}
                      onClick={() => {
                        setSelectedVariant(v);
                        setQty(1);
                      }}
                      className={`min-h-[44px] py-2.5 text-xs font-mono font-semibold rounded-xl border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                        active
                          ? 'border-zinc-900 bg-zinc-900 text-white dark-brand-invert'
                          : 'border-zinc-200 bg-white text-zinc-800 hover:border-zinc-400'
                      }`}
                    >
                      {v.size}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quantity + Primary CTA */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-zinc-200 rounded-xl bg-zinc-50 shrink-0">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="min-h-[48px] min-w-[44px] flex items-center justify-center text-zinc-700 hover:text-zinc-900 cursor-pointer"
                  aria-label={tr('পরিমাণ কমান', 'Decrease quantity')}
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-3 sm:px-4 text-sm font-mono tabular-nums font-semibold">
                  {qty}
                </span>
                <button
                  type="button"
                  disabled={maxSelectableQty < 1}
                  onClick={() =>
                    setQty((q) =>
                      Math.min(Math.max(1, maxSelectableQty), q + 1)
                    )
                  }
                  className="min-h-[48px] min-w-[44px] flex items-center justify-center text-zinc-700 hover:text-zinc-900 disabled:opacity-35 cursor-pointer"
                  aria-label={tr('পরিমাণ বাড়ান', 'Increase quantity')}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!selectedVariant || maxSelectableQty < 1}
                onClick={handleAdd}
                className="flex-1 min-h-[48px] py-3.5 px-5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#a50d25] rounded-xl transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                {addedFeedback ? (
                  <span className="inline-flex items-center justify-center gap-1.5">
                    <Check className="w-4 h-4" />
                    {tr('ব্যাগে যোগ হয়েছে', 'Added to Bag')}
                  </span>
                ) : (
                  tr('ব্যাগে যোগ করুন', 'Add to Bag')
                )}
              </button>
            </div>

            {addedFeedback && (
              <button
                type="button"
                onClick={onOpenBag}
                className="w-full min-h-[44px] py-2.5 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-xl cursor-pointer transition-colors"
              >
                {tr('শপিং ব্যাগ খুলুন ও অর্ডার করুন', 'Open Shopping Bag & Checkout')}
              </button>
            )}
          </div>

          {/* Fulfillment & Guarantee Notes */}
          <div className="pt-4 border-t border-zinc-200 space-y-2.5 text-xs text-zinc-600">
            <div className="flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-zinc-500 shrink-0" />
              <span>
                {tr(
                  '৳ ৫,০০০ টাকার বেশি খুচরা অর্ডারে সারা দেশে ফ্রি ডেলিভারি।',
                  'Free nationwide delivery on retail orders over ৳ 5,000.'
                )}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-zinc-500 shrink-0" />
              <span>
                {tr(
                  'অর্ডার সম্পন্ন হলে অফিসিয়াল ডাউনলোডযোগ্য PDF ক্যাশ মেমো পাবেন।',
                  'Official downloadable PDF cash memo generated upon completion.'
                )}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Related Footwear */}
      {relatedProducts.length > 0 && (
        <section className="pt-8 border-t border-zinc-200 space-y-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-2xl font-bold text-zinc-900">
              {tr(`${shopSettings.shopName} এর আরও জুতা`, `More from ${shopSettings.shopName}`)}
            </h2>
            <a
              href="/"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onBackToShop();
                }
              }}
              className="text-xs font-semibold text-[#C8102E] hover:underline cursor-pointer"
            >
              {tr('সব জুতা দেখুন', 'View All Footwear')}
            </a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {relatedProducts.slice(0, 3).map((item) => (
              <a
                key={item.id}
                href={`/product/${encodeURIComponent(item.slug)}`}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    onSelectProduct(item.slug);
                  }
                }}
                className="group block text-left bg-white rounded-xl border border-zinc-200 overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
              >
                <div className="aspect-4/3 bg-[#F4F4F5] overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-zinc-500 uppercase tracking-wide">
                    <span>{item.gender}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.category}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-zinc-900">
                    {item.title}
                  </h3>
                  <p className="font-mono text-sm font-semibold text-zinc-900 tabular-nums pt-1">
                    {formatBDT(item.minRetailPrice)}
                  </p>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
