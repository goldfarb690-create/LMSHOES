import {
  Eye,
  EyeOff,
  Languages,
  Lock,
  LogIn,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useShopSettings } from '../context/ShopSettingsContext';

export type AuthPortalMode = 'login' | 'register';

interface AuthPortalProps {
  initialMode?: AuthPortalMode;
  onModeChange?: (mode: AuthPortalMode) => void;
  titleOverride?: string;
  subtitleOverride?: string;
  compact?: boolean;
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthPortal({
  initialMode = 'login',
  onModeChange,
  titleOverride,
  subtitleOverride,
  compact = false,
}: AuthPortalProps) {
  const { signInWithGoogle, loginWithEmail, registerWithEmail, authError, clearAuthError } =
    useAuth();
  const { lang, setLang, tr } = usePreferences();
  const { shopSettings } = useShopSettings();

  const [mode, setMode] = useState<AuthPortalMode>(initialMode);
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const switchMode = (next: AuthPortalMode) => {
    setMode(next);
    setLocalError(null);
    clearAuthError();
    onModeChange?.(next);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();
    if (!loginEmail.trim() || !loginPassword) {
      setLocalError(tr('ইমেইল এবং পাসওয়ার্ড দিন।', 'Please enter your email and password.'));
      return;
    }
    setSubmitting(true);
    try {
      await loginWithEmail(loginEmail.trim(), loginPassword);
    } catch (err: any) {
      setLocalError(err?.message || tr('লগইন ব্যর্থ হয়েছে।', 'Login failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();

    if (regName.trim().length < 2) {
      setLocalError(tr('আপনার সম্পূর্ণ নাম লিখুন।', 'Please enter your full name.'));
      return;
    }
    if (!regEmail.trim()) {
      setLocalError(tr('সঠিক ইমেইল ঠিকানা লিখুন।', 'Please enter a valid email address.'));
      return;
    }
    if (regPhone.trim().length < 6) {
      setLocalError(tr('সঠিক মোবাইল নম্বর লিখুন।', 'Please enter a valid mobile number.'));
      return;
    }
    if (regPassword.length < 6) {
      setLocalError(
        tr('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 'Password must be at least 6 characters.')
      );
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setLocalError(tr('দুটি পাসওয়ার্ড মেলেনি।', 'Passwords do not match.'));
      return;
    }

    setSubmitting(true);
    try {
      await registerWithEmail({
        name: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        address: regAddress.trim(),
        password: regPassword,
        confirmPassword: regConfirmPassword,
      });
    } catch (err: any) {
      setLocalError(err?.message || tr('রেজিস্ট্রেশন ব্যর্থ হয়েছে।', 'Registration failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleClick = async () => {
    setLocalError(null);
    clearAuthError();
    setGoogleBusy(true);
    try {
      await signInWithGoogle();
    } finally {
      setGoogleBusy(false);
    }
  };

  const displayError = localError || authError;

  return (
    <div className={compact ? 'w-full' : 'max-w-lg mx-auto px-4 py-10 sm:py-14'}>
      <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="px-6 sm:px-8 pt-7 pb-5 border-b border-zinc-100 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 border border-zinc-200 flex items-center justify-center mx-auto">
            {mode === 'login' ? (
              <LogIn className="w-5 h-5 text-[#C8102E]" />
            ) : (
              <UserPlus className="w-5 h-5 text-[#C8102E]" />
            )}
          </div>
          <h1 className="font-display text-2xl font-bold text-zinc-900">
            {titleOverride ||
              (mode === 'login'
                ? tr(`${shopSettings.shopName} এ লগইন করুন`, `Sign in to ${shopSettings.shopName}`)
                : tr('নতুন অ্যাকাউন্ট খুলুন', 'Create New Account'))}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 leading-relaxed">
            {subtitleOverride ||
              tr(
                'ইমেইল ও পাসওয়ার্ড দিয়ে অথবা সরাসরি Google দিয়ে প্রবেশ করুন।',
                'Sign in with your email and password or continue directly with Google.'
              )}
          </p>

          {/* Tabs */}
          <div className="pt-3">
            <div className="grid grid-cols-2 p-1 bg-zinc-100 border border-zinc-200 rounded-xl">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`min-h-[40px] px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-zinc-900 dark-brand-invert text-white shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {tr('লগইন', 'Login')}
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`min-h-[40px] px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-zinc-900 dark-brand-invert text-white shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {tr('রেজিস্ট্রেশন', 'Register')}
              </button>
            </div>
          </div>
        </div>

        {/* Forms */}
        <div className="p-6 sm:p-8 space-y-5">
          {displayError && (
            <div className="p-3.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl leading-relaxed">
              {displayError}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  {tr('ইমেইল ঠিকানা', 'Email Address')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  {tr('পাসওয়ার্ড', 'Password')}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[44px] pl-10 pr-11 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={
                      showLoginPassword
                        ? tr('পাসওয়ার্ড লুকান', 'Hide password')
                        : tr('পাসওয়ার্ড দেখুন', 'Show password')
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-zinc-700 cursor-pointer"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || googleBusy}
                className="w-full min-h-[46px] py-3 px-4 text-sm font-semibold text-white bg-zinc-900 dark-brand-invert hover:bg-[#C8102E] rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? tr('লগইন হচ্ছে...', 'Signing in...')
                  : tr('ইমেইল ও পাসওয়ার্ড দিয়ে লগইন', 'Sign In with Email & Password')}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    {tr('সম্পূর্ণ নাম *', 'Full Name *')}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder={tr('আপনার নাম', 'Your name')}
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    {tr('মোবাইল নম্বর *', 'Mobile Number *')}
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      required
                      autoComplete="tel"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  {tr('ইমেইল ঠিকানা *', 'Email Address *')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  {tr('ঠিকানা (ঐচ্ছিক)', 'Address (Optional)')}
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    autoComplete="street-address"
                    value={regAddress}
                    onChange={(e) => setRegAddress(e.target.value)}
                    placeholder={tr('বাসা, রোড, এলাকা, জেলা', 'House, Road, Area, District')}
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    {tr('পাসওয়ার্ড *', 'Password *')}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder={tr('কমপক্ষে ৬ অক্ষর', 'Min 6 characters')}
                      className="w-full min-h-[44px] pl-10 pr-10 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((prev) => !prev)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-zinc-700 cursor-pointer"
                      aria-label={tr('পাসওয়ার্ড দেখুন/লুকান', 'Toggle password visibility')}
                    >
                      {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    {tr('পাসওয়ার্ড নিশ্চিত করুন *', 'Confirm Password *')}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showRegConfirm ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder={tr('আবার লিখুন', 'Re-enter password')}
                      className="w-full min-h-[44px] pl-10 pr-10 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegConfirm((prev) => !prev)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-zinc-700 cursor-pointer"
                      aria-label={tr('পাসওয়ার্ড দেখুন/লুকান', 'Toggle confirm password visibility')}
                    >
                      {showRegConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || googleBusy}
                className="w-full min-h-[46px] py-3 px-4 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#a50d25] rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? tr('অ্যাকাউন্ট তৈরি হচ্ছে...', 'Creating Account...')
                  : tr('রেজিস্ট্রেশন সম্পন্ন করুন', 'Create Account')}
              </button>
            </form>
          )}

          {/* Divider */}
          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-zinc-200" />
            <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              {tr('অথবা', 'OR')}
            </span>
            <div className="flex-1 border-t border-zinc-200" />
          </div>

          {/* Continue with Google */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleGoogleClick}
              disabled={googleBusy || submitting}
              className="w-full min-h-[46px] py-2.5 px-4 text-sm font-semibold text-zinc-900 bg-white hover:bg-zinc-50 border border-zinc-300 rounded-xl transition-colors inline-flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer"
            >
              <GoogleIcon />
              <span>
                {googleBusy
                  ? tr('Google যাচাই চলছে...', 'Verifying with Google...')
                  : tr('Google দিয়ে এগিয়ে যান', 'Continue with Google')}
              </span>
            </button>
            <p className="text-[11px] text-zinc-500 text-center flex items-center justify-center gap-1.5 leading-relaxed">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                {tr(
                  'প্রথমবার Google দিয়ে প্রবেশ করলে পাসওয়ার্ড ও তথ্য সেট করার অপশন আসবে — পরে ইমেইল ও পাসওয়ার্ড দিয়েও লগইন করতে পারবেন।',
                  'New Google sign-ins will set a password & contact info once so you can also sign in with email & password anytime.'
                )}
              </span>
            </p>
          </div>

          {/* Website Language Switcher */}
          {!compact && (
            <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 text-zinc-500">
                <Languages className="w-4 h-4" />
                {tr('ওয়েবসাইটের ভাষা', 'Website Language')}
              </span>
              <div className="inline-flex rounded-xl border border-zinc-200 p-0.5 bg-zinc-50">
                <button
                  type="button"
                  onClick={() => setLang('bn')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                    lang === 'bn'
                      ? 'bg-zinc-900 dark-brand-invert text-white'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  বাংলা
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                    lang === 'en'
                      ? 'bg-zinc-900 dark-brand-invert text-white'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  English
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
