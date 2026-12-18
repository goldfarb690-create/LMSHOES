/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AboutView } from './components/AboutView';
import { AccountView } from './components/AccountView';
import { AdminDashboard } from './components/AdminDashboard';
import type { AuthPortalMode } from './components/AuthPortal';
import { CartDrawer } from './components/CartDrawer';
import { GoogleOnboardingModal } from './components/GoogleOnboardingModal';
import { ActiveView, Navbar } from './components/Navbar';
import { OrdersView } from './components/OrdersView';
import { ProductDetailPage } from './components/ProductDetailPage';
import { Storefront } from './components/Storefront';
import { WholesalePortal } from './components/WholesalePortal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PreferencesProvider, usePreferences } from './context/PreferencesContext';
import { ShopSettingsProvider, useShopSettings } from './context/ShopSettingsContext';
import { stripHtmlTags } from './lib/sanitizeHtml';
import type { CartItem, Product } from './types';

const VALID_ADMIN_SECTION_SET = new Set([
  'dashboard',
  'event-calendar',
  'add-product',
  'inventory',
  'shop-page',
  'single-sale',
  'single-sale-list',
  'wholesale-sale',
  'wholesale-sale-list',
  'wholesale-order',
  'wholesale-table',
  'make-quotation',
  'quotation-list',
  'supplier-purchase',
  'add-supplier',
  'supplier-table',
  'product-table',
  'orders-manage',
  'sale-entries',
  'total-expenses',
  'staff',
  'expenses',
  'invoices',
  'invoice-studio',
  'business-card-studio',
  'ledger',
  'profile',
  'settings',
]);

const SAFE_PRODUCT_SLUG_REGEX = /^[a-zA-Z0-9-]{1,140}$/;

const FRONTEND_UNSAFE_URL_PATTERNS: RegExp[] = [
  /[\x00-\x1F\x7F]/,
  /(^|[\\/])\.\.([\\/]|$)/,
  /<\/?\s*script/i,
  /\b(?:javascript|vbscript)\s*:/i,
  /data\s*:\s*text\/html/i,
  /\bon(?:error|load|click|focus|mouseover|mouseenter|submit)\s*=/i,
  /\bunion\s+(?:all\s+)?select\b/i,
  /;\s*(?:drop|truncate|alter|delete)\s+(?:table|database)\b/i,
];

function hasSuspiciousUrlPayload(pathname: string, search = '', hash = ''): boolean {
  const combined = `${pathname}${search}${hash}`;
  if (combined.length > 1024) return true;
  if (/[<>"'`\\]/.test(pathname)) return true;

  let candidate = combined;
  for (let i = 0; i < 2; i += 1) {
    if (FRONTEND_UNSAFE_URL_PATTERNS.some((pattern) => pattern.test(candidate))) {
      return true;
    }
    try {
      const decoded = decodeURIComponent(candidate.replace(/\+/g, ' '));
      if (decoded === candidate) break;
      candidate = decoded;
    } catch {
      return true;
    }
  }

  return FRONTEND_UNSAFE_URL_PATTERNS.some((pattern) => pattern.test(candidate));
}

function parseRouteFromPath(
  pathname: string,
  search = '',
  hash = ''
): {
  view: ActiveView;
  productSlug: string | null;
  adminSection: string;
  authMode: AuthPortalMode;
  isInvalidUrl: boolean;
} {
  if (hasSuspiciousUrlPayload(pathname, search, hash)) {
    return {
      view: 'shop',
      productSlug: null,
      adminSection: 'dashboard',
      authMode: 'login',
      isInvalidUrl: true,
    };
  }

  const normalizedPath =
    pathname.length > 1 ? pathname.replace(/\/+$/, '') || '/' : pathname || '/';
  const segments = normalizedPath.split('/').filter(Boolean);

  if (normalizedPath === '/') {
    return { view: 'shop', productSlug: null, adminSection: 'dashboard', authMode: 'login', isInvalidUrl: false };
  }
  if (normalizedPath === '/about') {
    return { view: 'about', productSlug: null, adminSection: 'dashboard', authMode: 'login', isInvalidUrl: false };
  }
  if (normalizedPath === '/wholesale') {
    return { view: 'wholesale', productSlug: null, adminSection: 'dashboard', authMode: 'login', isInvalidUrl: false };
  }
  if (normalizedPath === '/orders') {
    return { view: 'orders', productSlug: null, adminSection: 'dashboard', authMode: 'login', isInvalidUrl: false };
  }
  if (normalizedPath === '/register') {
    return { view: 'account', productSlug: null, adminSection: 'dashboard', authMode: 'register', isInvalidUrl: false };
  }
  if (normalizedPath === '/login' || normalizedPath === '/account') {
    return { view: 'account', productSlug: null, adminSection: 'dashboard', authMode: 'login', isInvalidUrl: false };
  }

  if (segments[0] === 'product' && segments.length === 2) {
    try {
      const slug = decodeURIComponent(segments[1]);
      if (SAFE_PRODUCT_SLUG_REGEX.test(slug)) {
        return { view: 'shop', productSlug: slug, adminSection: 'dashboard', authMode: 'login', isInvalidUrl: false };
      }
    } catch {
      // fall through to invalid URL
    }
  }

  if (segments[0] === 'admin' && segments.length <= 2) {
    const sub = segments[1] || 'dashboard';
    if (VALID_ADMIN_SECTION_SET.has(sub)) {
      return { view: 'admin', productSlug: null, adminSection: sub, authMode: 'login', isInvalidUrl: false };
    }
  }

  return {
    view: 'shop',
    productSlug: null,
    adminSection: 'dashboard',
    authMode: 'login',
    isInvalidUrl: true,
  };
}

function updateSeoMeta(title: string, description: string) {
  document.title = title;
  const setMeta = (selector: string, content: string) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute('content', content);
  };
  setMeta('meta[name="description"]', description);
  setMeta('meta[property="og:title"]', title);
  setMeta('meta[property="og:description"]', description);
}

function AppShell() {
  const { profile, loading: authLoading } = useAuth();
  const { tr, lang } = usePreferences();
  const { shopSettings } = useShopSettings();
  const initialRoute = parseRouteFromPath(
    window.location.pathname,
    window.location.search,
    window.location.hash
  );
  const [activeView, setActiveView] = useState<ActiveView>(initialRoute.view);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(
    initialRoute.productSlug
  );
  const [adminSection, setAdminSection] = useState<string>(initialRoute.adminSection);
  const [authMode, setAuthMode] = useState<AuthPortalMode>(initialRoute.authMode);
  const [invalidUrlBlocked, setInvalidUrlBlocked] = useState<boolean>(initialRoute.isInvalidUrl);
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);

  const loadCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/products');
      if (res.ok) {
        const data = (await res.json()) as Product[];
        setProducts(data);
      }
    } catch (err) {
      console.error('Failed to load catalog:', err);
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    const onPopState = () => {
      const next = parseRouteFromPath(
        window.location.pathname,
        window.location.search,
        window.location.hash
      );
      setActiveView(next.view);
      setSelectedSlug(next.productSlug);
      setAdminSection(next.adminSection);
      setAuthMode(next.authMode);
      setInvalidUrlBlocked(next.isInvalidUrl);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (invalidUrlBlocked) {
      window.history.replaceState({}, '', '/');
    }
  }, [invalidUrlBlocked]);

  const navigateView = useCallback((view: ActiveView) => {
    setInvalidUrlBlocked(false);
    setActiveView(view);
    setSelectedSlug(null);
    const targetPath =
      view === 'shop' ? '/' : view === 'admin' ? '/admin/dashboard' : `/${view}`;
    if (view === 'admin') setAdminSection('dashboard');
    if (window.location.pathname !== targetPath || window.location.search || window.location.hash) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToProduct = useCallback((slug: string) => {
    if (!SAFE_PRODUCT_SLUG_REGEX.test(slug)) {
      setInvalidUrlBlocked(true);
      return;
    }
    setInvalidUrlBlocked(false);
    setActiveView('shop');
    setSelectedSlug(slug);
    const targetPath = `/product/${encodeURIComponent(slug)}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleAdminSectionRoute = useCallback((nextSection: string) => {
    const safeSection = VALID_ADMIN_SECTION_SET.has(nextSection) ? nextSection : 'dashboard';
    setInvalidUrlBlocked(false);
    setAdminSection(safeSection);
    const targetPath = `/admin/${encodeURIComponent(safeSection)}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  }, []);

  const activeProduct = useMemo(
    () => (selectedSlug ? products.find((p) => p.slug === selectedSlug) || null : null),
    [products, selectedSlug]
  );

  // Sync SEO <title>, favicon & <meta description> with dynamic shopSettings
  useEffect(() => {
    const brand = shopSettings.shopName || 'LM SHOES';
    if (shopSettings.logoUrl) {
      let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = shopSettings.logoUrl;
    }

    const hasDashboardRole =
      profile?.role === 'ADMIN' ||
      profile?.role === 'STORE_MANAGER' ||
      profile?.role === 'SALESMAN';

    if (invalidUrlBlocked) {
      updateSeoMeta(
        lang === 'bn' ? `পেজটি পাওয়া যায়নি | ${brand}` : `Page Not Found | ${brand}`,
        `${brand} — Footwear Retail & Wholesale.`
      );
    } else if (activeView === 'shop' && activeProduct) {
      updateSeoMeta(
        `${activeProduct.title} | ${brand}`,
        `${activeProduct.title} (${activeProduct.gender} · ${activeProduct.category}) — ${stripHtmlTags(activeProduct.description)}`
      );
    } else if (activeView === 'about') {
      updateSeoMeta(
        lang === 'bn' ? `আমাদের সম্পর্কে | ${brand}` : `About Us | ${brand}`,
        `Learn about ${brand} — our footwear craftsmanship, retail & B2B wholesale standards, showroom details, and nationwide delivery commitment.`
      );
    } else if (activeView === 'wholesale') {
      updateSeoMeta(
        lang === 'bn'
          ? `হোলসেল B2B পোর্টাল | ${brand}`
          : `Wholesale B2B Portal | ${brand}`,
        `Bulk multi-size footwear ordering portal for verified ${brand} retail partners and stockists.`
      );
    } else if (activeView === 'orders') {
      updateSeoMeta(
        lang === 'bn'
          ? `আমার অর্ডার ও ক্যাশ মেমো | ${brand}`
          : `My Orders & Cash Memos | ${brand}`,
        `Track retail and wholesale footwear orders and download official PDF cash memos from ${brand}.`
      );
    } else if (activeView === 'account') {
      updateSeoMeta(
        lang === 'bn' ? `আমার অ্যাকাউন্ট | ${brand}` : `My Account | ${brand}`,
        `Manage your ${brand} customer or wholesale partner profile, shipping address, and order history.`
      );
    } else if (activeView === 'admin' && hasDashboardRole) {
      updateSeoMeta(
        lang === 'bn'
          ? `অ্যাডমিন প্যানেল (${adminSection}) | ${brand}`
          : `Admin (${adminSection}) | ${brand}`,
        `${brand} Admin Management Portal — Inventory, Single Sale POS, Wholesale Orders, Suppliers & Accounting.`
      );
    } else if (activeView === 'admin') {
      updateSeoMeta(
        lang === 'bn' ? `প্রবেশ সংরক্ষিত | ${brand}` : `Access Restricted | ${brand}`,
        `${brand} — Footwear Retail & Wholesale.`
      );
    } else {
      updateSeoMeta(
        lang === 'bn'
          ? `${brand} — খুচরা ও পাইকারি জুতার শোরুম`
          : `${brand} — Footwear Retail & Wholesale`,
        `${brand} — Footwear Retail Storefront, B2B Wholesale Portal, Stock Management & Auto Memo System.`
      );
    }
  }, [activeView, activeProduct, adminSection, invalidUrlBlocked, lang, profile?.role, shopSettings.shopName, shopSettings.logoUrl]);

  const relatedProducts = useMemo(() => {
    if (!activeProduct) return [];
    return products.filter(
      (p) => p.id !== activeProduct.id && p.totalShopAvailable > 0
    );
  }, [products, activeProduct]);

  const getCartItemKey = (item: Pick<CartItem, 'cartKey' | 'variantId' | 'size'>) =>
    item.cartKey || `${item.variantId}::${item.size}`;

  const handleAddToCart = (incoming: CartItem) => {
    const incomingKey = getCartItemKey(incoming);
    setCart((prev) => {
      const existing = prev.find((i) => getCartItemKey(i) === incomingKey);
      if (existing) {
        return prev.map((i) =>
          getCartItemKey(i) === incomingKey
            ? {
                ...i,
                quantity: Math.min(i.maxAvailable, i.quantity + incoming.quantity),
              }
            : i
        );
      }
      return [...prev, { ...incoming, cartKey: incomingKey }];
    });
  };

  const handleUpdateQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          getCartItemKey(i) === cartKey
            ? {
                ...i,
                quantity: Math.min(i.maxAvailable, Math.max(0, i.quantity + delta)),
              }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const handleRemoveItem = (cartKey: string) => {
    setCart((prev) => prev.filter((i) => getCartItemKey(i) !== cartKey));
  };

  const totalCartPairs = cart.reduce((sum, item) => sum + item.quantity, 0);

  const isAdminFullscreen =
    !invalidUrlBlocked &&
    activeView === 'admin' &&
    (profile?.role === 'ADMIN' ||
      profile?.role === 'STORE_MANAGER' ||
      profile?.role === 'SALESMAN');

  useEffect(() => {
    if (!authLoading && activeView === 'admin' && !isAdminFullscreen && window.location.pathname.startsWith('/admin')) {
      window.history.replaceState({}, '', '/');
    }
  }, [authLoading, activeView, isAdminFullscreen]);

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col overflow-x-hidden">
      {!isAdminFullscreen && (
        <Navbar
          activeView={activeView}
          onNavigate={navigateView}
          cartCount={totalCartPairs}
          onOpenCart={() => setCartOpen(true)}
        />
      )}

      <main className="flex-1">
        {invalidUrlBlocked ? (
          <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-red-50 border border-red-200 text-[#C8102E] font-mono text-xl font-bold">
              404
            </div>
            <h1 className="font-display text-2xl font-bold text-zinc-900">
              {tr('অবৈধ লিংক — পেজটি পাওয়া যায়নি', 'Invalid URL — Page Not Found')}
            </h1>
            <p className="text-sm text-zinc-600">
              {tr(
                'আপনি যে ঠিকানাটি লিখেছেন তা সঠিক নয় বা নিরাপত্তার জন্য ব্লক করা হয়েছে।',
                'The URL you entered does not exist or was blocked for security.'
              )}
            </p>
            <button
              type="button"
              onClick={() => navigateView('shop')}
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-zinc-900 dark-brand-invert hover:bg-[#C8102E] rounded-lg cursor-pointer"
            >
              {tr('মূল শপে ফিরে যান', 'Return to Shop')}
            </button>
          </div>
        ) : (
          <>
        {activeView === 'shop' && selectedSlug && activeProduct && (
          <ProductDetailPage
            product={activeProduct}
            relatedProducts={relatedProducts}
            cart={cart}
            onBackToShop={() => navigateView('shop')}
            onSelectProduct={navigateToProduct}
            onAddToCart={handleAddToCart}
            onOpenBag={() => setCartOpen(true)}
            onNavigateWholesale={() => navigateView('wholesale')}
          />
        )}

        {activeView === 'shop' && selectedSlug && !activeProduct && !productsLoading && (
          <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
            <h1 className="font-display text-2xl font-bold text-zinc-900">
              {tr('পণ্যটি পাওয়া যায়নি', 'Product Not Found')}
            </h1>
            <p className="text-sm text-zinc-600">
              {tr(
                'এই জুতাটি বর্তমানে ক্যাটালগে সক্রিয় নাও থাকতে পারে।',
                'This footwear item may no longer be active in the catalog.'
              )}
            </p>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigateView('shop');
              }}
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-zinc-900 dark-brand-invert hover:bg-[#C8102E] rounded-lg cursor-pointer"
            >
              {tr('শপে ফিরে যান', 'Return to Shop')}
            </a>
          </div>
        )}

        {activeView === 'shop' && !selectedSlug && (
          <Storefront
            products={products}
            loading={productsLoading}
            onSelectProduct={navigateToProduct}
            onNavigateWholesale={() => navigateView('wholesale')}
            onNavigateAbout={() => navigateView('about')}
          />
        )}

        {activeView === 'about' && (
          <AboutView
            onNavigate={navigateView}
            totalCatalogModels={products.filter((p) => p.totalShopAvailable > 0).length}
          />
        )}

        {activeView === 'wholesale' && (
          <WholesalePortal
            products={products}
            onOrderSuccess={loadCatalog}
            onBackToShop={() => navigateView('shop')}
          />
        )}

        {activeView === 'orders' && <OrdersView />}

        {activeView === 'admin' && authLoading && (
          <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-2">
            <p className="text-sm font-medium text-zinc-600">
              {tr('অ্যাক্সেস যাচাই করা হচ্ছে...', 'Verifying access...')}
            </p>
          </div>
        )}

        {activeView === 'admin' && !authLoading && !isAdminFullscreen && (
          <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-red-50 border border-red-200 text-[#C8102E] font-mono text-lg font-bold">
              403
            </div>
            <h1 className="font-display text-2xl font-bold text-zinc-900">
              {tr('অ্যাডমিন প্যানেলে প্রবেশের অনুমতি নেই', 'Access Restricted')}
            </h1>
            <p className="text-sm text-zinc-600">
              {tr(
                'এই পেজটি শুধুমাত্র অনুমোদিত অ্যাডমিন, স্টোর ম্যানেজার বা সেলসম্যানের জন্য সংরক্ষিত।',
                'This section is restricted to authorized Admin, Store Manager, or Salesman accounts.'
              )}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {!profile && (
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    navigateView('account');
                  }}
                  className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-red-700 rounded-lg cursor-pointer"
                >
                  {tr('স্টাফ / অ্যাডমিন লগইন', 'Staff / Admin Login')}
                </button>
              )}
              <button
                type="button"
                onClick={() => navigateView('shop')}
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-zinc-900 dark-brand-invert hover:bg-zinc-800 rounded-lg cursor-pointer"
              >
                {tr('শপে ফিরে যান', 'Return to Shop')}
              </button>
            </div>
          </div>
        )}

        {isAdminFullscreen && (
          <AdminDashboard
            products={products}
            onRefreshCatalog={loadCatalog}
            onExitAdmin={() => navigateView('shop')}
            initialSection={adminSection}
            onSectionChange={handleAdminSectionRoute}
          />
        )}

        {activeView === 'account' && (
          <AccountView
            onNavigate={navigateView}
            initialAuthMode={authMode}
            onAuthModeChange={(nextMode) => {
              setAuthMode(nextMode);
              if (!profile) {
                const targetPath = nextMode === 'register' ? '/register' : '/login';
                if (window.location.pathname !== targetPath) {
                  window.history.pushState({}, '', targetPath);
                }
              }
            }}
          />
        )}
          </>
        )}
      </main>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        onOrderSuccess={loadCatalog}
        onOpenAuth={(mode) => {
          setAuthMode(mode || 'login');
          setCartOpen(false);
          navigateView('account');
        }}
      />

      <GoogleOnboardingModal />
    </div>
  );
}

export default function App() {
  return (
    <PreferencesProvider>
      <ShopSettingsProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </ShopSettingsProvider>
    </PreferencesProvider>
  );
}
