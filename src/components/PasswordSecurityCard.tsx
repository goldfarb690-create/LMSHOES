import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';

interface PasswordSecurityCardProps {
  accentVariant?: 'crimson' | 'indigo';
}

export function PasswordSecurityCard({ accentVariant = 'crimson' }: PasswordSecurityCardProps) {
  const {
    profile,
    firebaseUser,
    changePassword,
    reverifyWithGoogleAndChangePassword,
  } = useAuth();
  const { tr } = usePreferences();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!profile) return null;

  const hasPassword = Boolean(profile.hasPassword);
  const focusClass =
    accentVariant === 'indigo'
      ? 'focus:border-[#4F46E5]'
      : 'focus:border-zinc-900';
  const buttonClass =
    accentVariant === 'indigo'
      ? 'bg-[#4F46E5] hover:bg-[#4338CA]'
      : 'bg-zinc-900 dark-brand-invert hover:bg-[#C8102E]';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (hasPassword && !currentPassword) {
      setError(tr('বর্তমান পাসওয়ার্ড লিখুন।', 'Please enter your current password.'));
      return;
    }
    if (newPassword.length < 6) {
      setError(
        tr('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 'New password must be at least 6 characters.')
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(tr('নতুন দুটি পাসওয়ার্ড মেলেনি।', 'New passwords do not match.'));
      return;
    }

    setSaving(true);
    try {
      await changePassword({
        ...(hasPassword ? { currentPassword } : {}),
        newPassword,
        confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMsg(
        hasPassword
          ? tr(
              'পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করতে পারবেন।',
              'Password updated successfully. You can now sign in with your new password.'
            )
          : tr(
              'পাসওয়ার্ড সেট করা হয়েছে! এখন ইমেইল ও পাসওয়ার্ড দিয়েও লগইন করতে পারবেন।',
              'Password has been set! You can now also sign in with your email and password.'
            )
      );
    } catch (err: any) {
      setError(err?.message || tr('পাসওয়ার্ড আপডেট করা যায়নি।', 'Failed to update password.'));
    } finally {
      setSaving(false);
    }
  };

  const handleGoogleReset = async () => {
    setError(null);
    setSuccessMsg(null);
    if (newPassword.length < 6) {
      setError(
        tr(
          'আগে উপরে কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড লিখুন, তারপর Google দিয়ে ভেরিফাই করুন।',
          'Enter a new password (min 6 characters) above first, then verify with Google.'
        )
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(tr('নতুন দুটি পাসওয়ার্ড মেলেনি।', 'New passwords do not match.'));
      return;
    }

    setGoogleBusy(true);
    try {
      await reverifyWithGoogleAndChangePassword({ newPassword, confirmPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMsg(
        tr(
          'Google ভেরিফিকেশনের মাধ্যমে পাসওয়ার্ড আপডেট সম্পন্ন হয়েছে।',
          'Password updated via Google verification.'
        )
      );
    } catch (err: any) {
      setError(
        err?.message || tr('Google ভেরিফিকেশন সম্পন্ন হয়নি।', 'Google verification failed.')
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <div className="bg-white border border-zinc-200 rounded-2xl p-6 sm:p-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-200 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <KeyRound
              className={`w-4 h-4 ${
                accentVariant === 'indigo' ? 'text-[#4F46E5]' : 'text-[#C8102E]'
              }`}
            />
            <h2 className="font-display text-lg font-bold text-zinc-900">
              {tr('পাসওয়ার্ড ও নিরাপত্তা', 'Password & Security')}
            </h2>
          </div>
          <p className="text-xs text-zinc-500">
            {hasPassword
              ? tr(
                  'আপনি ইমেইল ও পাসওয়ার্ড অথবা Google যেকোনো মাধ্যমেই এই অ্যাকাউন্টে লগইন করতে পারবেন।',
                  'You can sign in to this account using either Email & Password or Google.'
                )
              : tr(
                  'এখনই একটি পাসওয়ার্ড সেট করুন যাতে আপনি ইমেইল ও পাসওয়ার্ড দিয়েও সরাসরি লগইন করতে পারেন।',
                  'Set a password now so you can also sign in directly using your email and password.'
                )}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 w-fit ${
            hasPassword
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-amber-50 text-amber-800 border border-amber-200'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          {hasPassword
            ? tr('পাসওয়ার্ড সেট করা আছে', 'Password Enabled')
            : tr('পাসওয়ার্ড সেট করা নেই', 'Password Not Set')}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {hasPassword && (
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              {tr('বর্তমান পাসওয়ার্ড', 'Current Password')}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={tr('বর্তমান পাসওয়ার্ড লিখুন', 'Enter current password')}
                className={`w-full min-h-[44px] pl-10 pr-10 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none ${focusClass}`}
              />
              <button
                type="button"
                onClick={() => setShowCurrent((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-zinc-700 cursor-pointer"
                aria-label={tr('পাসওয়ার্ড দেখুন/লুকান', 'Toggle password visibility')}
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {showCurrent && !currentPassword && (
              <p className="mt-1.5 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 leading-relaxed">
                {tr(
                  'নিরাপত্তার কারণে সংরক্ষিত পাসওয়ার্ড এখানে পড়া বা দেখানো যায় না—আপনার বর্তমান পাসওয়ার্ড টাইপ করলে চোখের আইকন দিয়ে দেখতে পাবেন। পাসওয়ার্ড ভুলে গেলে নিচে Google ভেরিফাই করে নতুন পাসওয়ার্ড সেট করুন।',
                  'For your security, saved passwords are encrypted on our server and cannot be retrieved. Type your current password to verify it, or use Google verification below to set a new one.'
                )}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              {hasPassword
                ? tr('নতুন পাসওয়ার্ড', 'New Password')
                : tr('পাসওয়ার্ড লিখুন', 'Set Password')}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showNew ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={tr('কমপক্ষে ৬ অক্ষর', 'Min 6 characters')}
                className={`w-full min-h-[44px] pl-10 pr-10 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none ${focusClass}`}
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-zinc-700 cursor-pointer"
                aria-label={tr('পাসওয়ার্ড দেখুন/লুকান', 'Toggle password visibility')}
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              {tr('পাসওয়ার্ড নিশ্চিত করুন', 'Confirm Password')}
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
                className={`w-full min-h-[44px] pl-10 pr-10 py-2.5 text-sm border border-zinc-200 rounded-xl focus:outline-none ${focusClass}`}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-zinc-400 hover:text-zinc-700 cursor-pointer"
                aria-label={tr('পাসওয়ার্ড দেখুন/লুকান', 'Toggle password visibility')}
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {successMsg && (
          <div className="p-3.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && (
          <div className="p-3.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl">
            {error}
          </div>
        )}

        <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {hasPassword && firebaseUser ? (
            <button
              type="button"
              onClick={handleGoogleReset}
              disabled={googleBusy || saving}
              className="min-h-[42px] px-4 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
            >
              {googleBusy
                ? tr('Google যাচাই চলছে...', 'Verifying Google...')
                : tr(
                    'Google ভেরিফাই করে নতুন পাসওয়ার্ড দিন',
                    'Reset via Google Verification'
                  )}
            </button>
          ) : (
            <span />
          )}

          <button
            type="submit"
            disabled={saving || googleBusy}
            className={`w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white rounded-xl transition-colors disabled:opacity-50 cursor-pointer ${buttonClass}`}
          >
            {saving
              ? tr('সংরক্ষণ হচ্ছে...', 'Updating...')
              : hasPassword
              ? tr('পাসওয়ার্ড পরিবর্তন করুন', 'Update Password')
              : tr('পাসওয়ার্ড সেট করুন', 'Set Password')}
          </button>
        </div>
      </form>
    </div>
  );
}
