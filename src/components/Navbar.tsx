import {
  Bell,
  ChevronRight,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Shield,
  ShoppingBag,
  Sun,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useShopSettings } from '../context/ShopSettingsContext';

export type ActiveView = 'shop' | 'about' | 'wholesale' | 'orders' | 'admin' | 'account';

interface NavbarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  cartCount: number;
  onOpenCart: () => void;
}

const VIEW_HREFS: Record<ActiveView, string> = {
  shop: '/',
  about: '/about',
  wholesale: '/wholesale',
  orders: '/orders',
  admin: '/admin/dashboard',
  account: '/account',
};

export function Navbar({
  activeView,
  onNavigate,
  cartCount,
  onOpenCart,
}: NavbarProps) {
  const { firebaseUser, profile, logout } = useAuth();
  const { theme, setTheme, toggleTheme, tr } = usePreferences();
  const { shopSettings } = useShopSettings();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [themeExpanded, setThemeExpanded] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const isLoggedIn = Boolean(profile || firebaseUser);
  const isAdminOrStaff =
    profile?.role === 'ADMIN' ||
    profile?.role === 'STORE_MANAGER' ||
    profile?.role === 'SALESMAN';
  const isWholesalePortalVisible = shopSettings.pageVisibility?.wholesalePortal !== false;
  const canAccessWholesale =
    isWholesalePortalVisible &&
    (profile?.role === 'ADMIN' ||
      (profile?.role === 'WHOLESALER' && profile?.wholesalerStatus === 'APPROVED'));

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [profileMenuOpen]);

  const navItems: Array<{ id: ActiveView; label: string }> = [
    { id: 'shop', label: tr('শপ', 'Shop') },
    { id: 'about', label: tr('আমাদের সম্পর্কে', 'About') },
    ...(canAccessWholesale
      ? [{ id: 'wholesale' as ActiveView, label: tr('হোলসেল', 'Wholesale') }]
      : []),
    { id: 'orders', label: tr('আমার অর্ডার', 'My Orders') },
    ...(isAdminOrStaff
      ? [{ id: 'admin' as ActiveView, label: tr('অ্যাডমিন', 'Admin') }]
      : []),
    ...(isLoggedIn
      ? [{ id: 'account' as ActiveView, label: tr('অ্যাকাউন্ট', 'Account') }]
      : []),
  ];

  const handleSelect = (e: React.MouseEvent, view: ActiveView) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      onNavigate(view);
      setMobileOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-zinc-200">
      <div className="w-[92%] sm:w-[85%] mx-auto h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Logo & Wordmark */}
        <a
          href="/"
          onClick={(e) => handleSelect(e, 'shop')}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8102E] rounded"
        >
          {shopSettings.logoUrl && (
            <img
              src={shopSettings.logoUrl}
              alt={shopSettings.shopName}
              className="w-8 h-8 rounded-lg object-contain border border-zinc-200 bg-white shrink-0"
            />
          )}
          <span>{shopSettings.shopName || 'LM SHOES'}</span>
        </a>

        {/* Zone 2: Clean single-line text navigation (Desktop) */}
        <nav className="hidden md:flex items-center gap-7">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <a
                key={item.id}
                href={VIEW_HREFS[item.id]}
                onClick={(e) => handleSelect(e, item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8102E] rounded ${
                  isActive
                    ? 'text-[#C8102E] underline underline-offset-8 decoration-2'
                    : 'text-zinc-600 hover:text-zinc-900 hover:underline hover:underline-offset-8'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Mobile = Cart Icon + Bars Icon; Desktop = Full Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {!isLoggedIn && (
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={tr('থিম পরিবর্তন করুন', 'Toggle dark/light mode')}
              title={
                theme === 'dark'
                  ? tr('লাইট মোড চালু করুন', 'Switch to Light Mode')
                  : tr('ডার্ক মোড চালু করুন', 'Switch to Dark Mode')
              }
              className="hidden md:flex min-h-[40px] min-w-[40px] items-center justify-center text-zinc-700 hover:text-zinc-900 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-lg transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          )}

          {isLoggedIn && isAdminOrStaff && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              aria-label={tr('নোটিফিকেশন ও অ্যাডমিন', 'Notifications & Admin')}
              title={tr('নোটিফিকেশন ও অ্যাডমিন প্যানেল', 'Notifications & Admin Panel')}
              className="hidden md:flex min-h-[40px] min-w-[40px] items-center justify-center text-zinc-700 hover:text-[#C8102E] bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-lg transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
            </button>
          )}

          {/* Mobile Compact Cart Icon */}
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={tr(`ব্যাগ (${cartCount})`, `Bag (${cartCount})`)}
            className="md:hidden relative min-h-[40px] min-w-[40px] flex items-center justify-center text-zinc-800 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8102E]"
          >
            <ShoppingBag className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-[#C8102E] text-white font-mono text-[10px] font-bold flex items-center justify-center rounded-full shadow-xs">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </button>

          {/* Desktop Bag Button */}
          <button
            type="button"
            onClick={onOpenCart}
            className="hidden md:inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-zinc-900 dark-brand-invert hover:bg-[#C8102E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8102E]"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="tabular-nums">
              {tr('ব্যাগ', 'Bag')} ({cartCount})
            </span>
          </button>

          {/* Desktop Login / Profile */}
          {!isLoggedIn ? (
            <button
              type="button"
              onClick={() => onNavigate('account')}
              className="hidden md:inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 text-sm font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8102E]"
            >
              <LogIn className="w-4 h-4" />
              <span>{tr('লগইন', 'Login')}</span>
            </button>
          ) : (
            <div ref={profileMenuRef} className="hidden md:block relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-label={tr('প্রোফাইল মেনু', 'Profile menu')}
                aria-expanded={profileMenuOpen}
                className="w-10 h-10 rounded-full flex items-center justify-center bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-2 border-[#C8102E]/70 hover:border-[#C8102E] overflow-hidden transition-all duration-300 cursor-pointer shadow-2xs"
              >
                {firebaseUser?.photoURL ? (
                  <img
                    src={firebaseUser.photoURL}
                    alt={profile?.name || 'Profile'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-4 h-4" />
                )}
              </button>

              <div
                className={`absolute right-0 top-full pt-2 w-64 z-50 transition-all duration-300 ease-out origin-top-right ${
                  profileMenuOpen
                    ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
                    : 'opacity-0 -translate-y-1.5 scale-95 pointer-events-none'
                }`}
              >
                <div className="bg-white border border-zinc-200 rounded-2xl shadow-xl p-2 space-y-1">
                  <div className="px-3 py-2 border-b border-zinc-100">
                    <p className="text-xs font-semibold text-zinc-900 truncate">
                      {profile?.name || firebaseUser?.displayName || tr('ইউজার', 'User')}
                    </p>
                    <p className="text-[11px] text-zinc-500 truncate">
                      {profile?.email || firebaseUser?.email || ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('account');
                      setProfileMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 rounded-xl transition-colors cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-2.5">
                      <User className="w-3.5 h-3.5 text-[#C8102E]" />
                      <span>{tr('প্রোফাইল', 'Profile')}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                  </button>

                  {isAdminOrStaff && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('admin');
                        setProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 rounded-xl transition-colors cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <Shield className="w-3.5 h-3.5 text-[#C8102E]" />
                        <span>{tr('অ্যাডমিন প্যানেল', 'Admin Panel')}</span>
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                    </button>
                  )}

                  {/* Expandable Theme Accordion */}
                  <div className="rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setThemeExpanded((prev) => !prev)}
                      aria-expanded={themeExpanded}
                      className="w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 rounded-xl transition-colors cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        {theme === 'dark' ? (
                          <Moon className="w-3.5 h-3.5 text-amber-500" />
                        ) : (
                          <Sun className="w-3.5 h-3.5 text-amber-500" />
                        )}
                        <span>{tr('থিম', 'Theme')}</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                        <span>
                          {theme === 'dark'
                            ? tr('ডার্ক', 'Dark')
                            : tr('লাইট', 'Light')}
                        </span>
                        <ChevronRight
                          className={`w-3.5 h-3.5 text-zinc-400 transition-transform duration-300 ${
                            themeExpanded ? 'rotate-90' : ''
                          }`}
                        />
                      </span>
                    </button>

                    <div
                      className={`grid transition-all duration-300 ease-out ${
                        themeExpanded
                          ? 'grid-rows-[1fr] opacity-100 mt-1.5'
                          : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="grid grid-cols-2 gap-1.5 px-1 pb-1">
                          <button
                            type="button"
                            onClick={() => setTheme('dark')}
                            className={`flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium rounded-lg border transition-all duration-200 cursor-pointer ${
                              theme === 'dark'
                                ? 'border-amber-500 bg-amber-500/15 text-amber-400 shadow-2xs'
                                : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                            }`}
                          >
                            <Moon className="w-3.5 h-3.5" />
                            <span>{tr('ডার্ক', 'Dark')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setTheme('light')}
                            className={`flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium rounded-lg border transition-all duration-200 cursor-pointer ${
                              theme === 'light'
                                ? 'border-amber-500 bg-amber-50 text-amber-700 shadow-2xs'
                                : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                            }`}
                          >
                            <Sun className="w-3.5 h-3.5" />
                            <span>{tr('লাইট', 'Light')}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-1 mt-1 border-t border-zinc-100">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer text-left"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{tr('লগআউট', 'Sign out')}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Mobile Hamburger Bars Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={tr('মেনু খুলুন', 'Toggle Menu')}
            aria-expanded={mobileOpen}
            className="md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center text-zinc-800 bg-zinc-50 hover:bg-zinc-100 rounded-xl border border-zinc-200 cursor-pointer transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Right Slide-In Drawer (70% Width) */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            />

            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              aria-label={tr('মোবাইল নেভিগেশন', 'Mobile Navigation')}
              className="relative z-10 w-[70%] max-w-[320px] h-[100dvh] bg-white border-l border-zinc-200 shadow-2xl flex flex-col"
            >
              {/* Drawer Header */}
              <div className="px-4 py-3.5 border-b border-zinc-100 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  {isLoggedIn ? (
                    <>
                      <div className="w-9 h-9 rounded-full bg-zinc-100 border-2 border-[#C8102E]/70 overflow-hidden flex items-center justify-center shrink-0">
                        {firebaseUser?.photoURL ? (
                          <img
                            src={firebaseUser.photoURL}
                            alt={profile?.name || 'Profile'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="w-4 h-4 text-zinc-700" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-900 truncate">
                          {profile?.name ||
                            firebaseUser?.displayName ||
                            shopSettings.shopName ||
                            'LM SHOES'}
                        </p>
                        <p className="text-[11px] text-zinc-500 truncate">
                          {profile?.email || firebaseUser?.email || tr('অ্যাকাউন্ট', 'Account')}
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center gap-2 min-w-0">
                      {shopSettings.logoUrl && (
                        <img
                          src={shopSettings.logoUrl}
                          alt={shopSettings.shopName}
                          className="w-7 h-7 rounded-lg object-contain border border-zinc-200 bg-white shrink-0"
                        />
                      )}
                      <span className="font-display font-bold text-base text-zinc-900 truncate">
                        {shopSettings.shopName || 'LM SHOES'}
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label={tr('মেনু বন্ধ করুন', 'Close menu')}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-xl cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Nav Links */}
              <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
                {navItems.map((item) => {
                  const isActive = activeView === item.id;
                  return (
                    <a
                      key={item.id}
                      href={VIEW_HREFS[item.id]}
                      onClick={(e) => handleSelect(e, item.id)}
                      className={`min-h-[44px] flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-xl cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#C8102E]/10 text-[#C8102E] font-semibold'
                          : 'text-zinc-700 hover:bg-zinc-100'
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronRight
                        className={`w-4 h-4 ${
                          isActive ? 'text-[#C8102E]' : 'text-zinc-400'
                        }`}
                      />
                    </a>
                  );
                })}

                <div className="pt-2 mt-2 border-t border-zinc-100 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenCart();
                    }}
                    className="w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-zinc-800 bg-zinc-50 hover:bg-zinc-100 rounded-xl cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <ShoppingBag className="w-4 h-4 text-[#C8102E]" />
                      <span>{tr('শপিং ব্যাগ', 'Shopping Bag')}</span>
                    </span>
                    <span className="px-2 py-0.5 text-xs font-mono font-bold bg-[#C8102E] text-white rounded-full">
                      {cartCount}
                    </span>
                  </button>

                  {isLoggedIn && isAdminOrStaff && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        onNavigate('admin');
                      }}
                      className="w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-100 rounded-xl cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <Bell className="w-4 h-4 text-[#C8102E]" />
                        <span>{tr('অ্যাডমিন প্যানেল', 'Admin Panel')}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-zinc-400" />
                    </button>
                  )}
                </div>
              </div>

              {/* Drawer Footer: Theme & Auth */}
              <div className="p-3 border-t border-zinc-100 space-y-2.5 shrink-0 bg-zinc-50/70">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium rounded-xl border transition-all cursor-pointer ${
                      theme === 'light'
                        ? 'border-amber-500 bg-amber-50 text-amber-700'
                        : 'border-zinc-200 bg-white text-zinc-600'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>{tr('লাইট', 'Light')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium rounded-xl border transition-all cursor-pointer ${
                      theme === 'dark'
                        ? 'border-amber-500 bg-amber-500/15 text-amber-400'
                        : 'border-zinc-200 bg-white text-zinc-600'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>{tr('ডার্ক', 'Dark')}</span>
                  </button>
                </div>

                {!isLoggedIn ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onNavigate('account');
                    }}
                    className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-zinc-900 dark-brand-invert hover:bg-[#C8102E] rounded-xl cursor-pointer transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{tr('লগইন / অ্যাকাউন্ট', 'Login / Account')}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      logout();
                    }}
                    className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl cursor-pointer transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{tr('লগআউট', 'Sign out')}</span>
                  </button>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </header>
  );
}

