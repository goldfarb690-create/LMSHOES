import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  MapPin,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';

export function GoogleOnboardingModal() {
  const { profile, firebaseUser, needsGoogleSetup, completeGoogleSetup, logout } = useAuth();
  const { tr } = usePreferences();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isVisible = Boolean(needsGoogleSetup && profile && !profile.hasPassword);

  useEffect(() => {
    if (profile) {
      setName(profile.name || firebaseUser?.displayName || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
    }
  }, [profile, firebaseUser]);

  useEffect(() => {
    if (!isVisible) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isVisible]);

  if (!isVisible || !profile) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError(tr('আপনার সম্পূর্ণ নাম লিখুন।', 'Please enter your full name.'));
      return;
    }
    if (phone.trim().length < 6) {
      setError(tr('সঠিক মোবাইল নম্বর অবশ্যই দিতে হবে।', 'A valid mobile number is required.'));
      return;
    }
    if (password.length < 6) {
      setError(
        tr('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 'Password must be at least 6 characters.')
      );
      return;
    }
    if (password !== confirmPassword) {
      setError(tr('দুটি পাসওয়ার্ড মেলেনি।', 'Passwords do not match.'));
      return;
    }

    setSaving(true);
    try {
      await completeGoogleSetup({
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        password,
        confirmPassword,
      });
    } catch (err: any) {
      setError(err?.message || tr('তথ্য সংরক্ষণ করা যায়নি।', 'Failed to save account details.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-onboarding-title"
    >
      <div className="bg-white border border-zinc-200 rounded-2xl shadow-2xl w-full max-w-lg my-auto overflow-hidden">
        {/* Top Verified Banner */}
        <div className="bg-zinc-900 dark:bg-[#141418] text-white px-6 py-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {tr('Google ভেরিফিকেশন সম্পন্ন', 'Google Verified')}
            </span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {tr('ভিন্ন অ্যাকাউন্ট ব্যবহার করুন', 'Switch Account')}
            </button>
          </div>
          <div>
            <h2 id="google-onboarding-title" className="font-display text-xl font-bold text-white">
              {tr('অ্যাকাউন্ট সম্পূর্ণ করুন ও পাসওয়ার্ড সেট করুন', 'Complete Account & Set Password')}
            </h2>
            <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
              {tr(
                `${profile.email} এর জন্য একটি পাসওয়ার্ড ও যোগাযোগের তথ্য দিন। এরপর আপনি ইমেইল ও পাসওয়ার্ড অথবা Google যেকোনোভাবেই লগইন করতে পারবেন।`,
                `Set a mandatory password and contact info for ${profile.email}. You can then sign in anytime via either Email & Password or Google.`
              )}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl">
              {error}
            </div>
          )}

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
                  value={name}
                  onChange={(e) => setName(e.target.value)}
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
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-sm font-mono border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              {tr('ডেলিভারি / দোকানের ঠিকানা (ঐচ্ছিক)', 'Delivery / Shop Address (Optional)')}
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3 pointer-events-none" />
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={tr('বাসা, রোড, এলাকা, জেলা', 'House, Road, Area, District')}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-zinc-100 space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
              <ShieldCheck className="w-4 h-4 text-[#C8102E]" />
              <span>{tr('পাসওয়ার্ড সেট করুন (আবশ্যক)', 'Set Account Password (Required)')}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  {tr('নতুন পাসওয়ার্ড *', 'Password *')}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tr('কমপক্ষে ৬ অক্ষর', 'Min 6 characters')}
                    className="w-full min-h-[44px] pl-10 pr-10 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-zinc-700 cursor-pointer"
                    aria-label={tr('পাসওয়ার্ড দেখুন/লুকান', 'Toggle password visibility')}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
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
                    type={showConfirm ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={tr('আবার লিখুন', 'Re-enter password')}
                    className="w-full min-h-[44px] pl-10 pr-10 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none focus:border-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-zinc-700 cursor-pointer"
                    aria-label={tr('পাসওয়ার্ড দেখুন/লুকান', 'Toggle confirm password visibility')}
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] py-3 px-4 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#a50d25] rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
          >
            {saving
              ? tr('সংরক্ষণ হচ্ছে...', 'Saving Account...')
              : tr('পাসওয়ার্ড ও তথ্য সেভ করে এগিয়ে যান', 'Save Password & Continue')}
          </button>
        </form>
      </div>
    </div>
  );
}
