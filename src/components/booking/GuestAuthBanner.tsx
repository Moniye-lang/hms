'use client';

import React, { useState } from 'react';
import { useHotelStore } from '@/store';
import { CheckCircle2, LogOut, Mail, Lock, Users } from 'lucide-react';

interface GuestAuthBannerProps {
  onAuthenticated?: (name: string, email: string) => void;
}

export const GuestAuthBanner: React.FC<GuestAuthBannerProps> = ({ onAuthenticated }) => {
  const guestSession = useHotelStore((s) => s.guestSession);
  const signInGuest = useHotelStore((s) => s.signInGuest);
  const signOutGuest = useHotelStore((s) => s.signOutGuest);

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleGoogleSignIn = () => {
    const demoName = 'Alexander Vance';
    const demoEmail = 'alexander.vance@gmail.com';
    signInGuest({ name: demoName, email: demoEmail, provider: 'google' });
    onAuthenticated?.(demoName, demoEmail);
  };

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim().includes('@') || password.length < 4) {
      setError('Please enter a valid email and password (4+ characters).');
      return;
    }
    const finalName =
      mode === 'signup' && name.trim()
        ? name.trim()
        : email.split('@')[0].replace(/[._]/g, ' ');
    setError('');
    signInGuest({ name: finalName, email: email.trim(), provider: 'email' });
    onAuthenticated?.(finalName, email.trim());
  };

  if (guestSession) {
    return (
      <div className="bg-[#FBF5DF] border border-[#E5D8B0] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs sm:text-sm font-bold text-[#1E293B]">
              Signed in as {guestSession.name}
            </p>
            <p className="text-[11px] text-[#334155]">
              {guestSession.email} &bull;{' '}
              {guestSession.provider === 'google' ? 'Google Account' : 'Email Account'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={signOutGuest}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5D8B0] bg-[#FDF8E7] hover:bg-white text-xs font-semibold text-[#1E293B] transition-colors self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[#FBF5DF] border border-[#E5D8B0] rounded-2xl p-6 sm:p-7 space-y-5 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#1E293B]">
            Sign In or Create an Account to Book
          </h2>
          <p className="text-xs text-[#334155] mt-0.5">
            Your reservation and 6-character stay passkey will be linked to your account.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] self-start">
          <button
            type="button"
            onClick={() => setMode('signin')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              mode === 'signin'
                ? 'bg-[#1E293B] text-[#FDF8E7]'
                : 'text-[#334155] hover:text-[#1E293B]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              mode === 'signup'
                ? 'bg-[#1E293B] text-[#FDF8E7]'
                : 'text-[#334155] hover:text-[#1E293B]'
            }`}
          >
            Sign Up
          </button>
        </div>
      </div>

      {/* Continue with Google */}
      <button
        type="button"
        onClick={handleGoogleSignIn}
        className="w-full py-3 px-4 rounded-xl bg-white hover:bg-[#FDF8E7] border border-[#DFD8CA] text-[#1E293B] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2.5 shadow-xs transition-all cursor-pointer"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        <span>Continue with Google</span>
      </button>

      <div className="relative flex items-center justify-center">
        <div className="border-t border-[#E5D8B0] w-full" />
        <span className="px-3 bg-[#FBF5DF] text-[11px] text-[#475569] uppercase tracking-wider shrink-0">
          or with email
        </span>
        <div className="border-t border-[#E5D8B0] w-full" />
      </div>

      <form onSubmit={handleEmailSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        {mode === 'signup' && (
          <div className="space-y-1 sm:col-span-3">
            <label className="text-[11px] font-semibold text-[#1E293B] flex items-center gap-1">
              <Users className="w-3 h-3 text-gold-700" /> Full Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Chinedu Okafor"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#DFD8CA] bg-[#FDF8E7] text-xs text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-gold-500"
            />
          </div>
        )}
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-[#1E293B] flex items-center gap-1">
            <Mail className="w-3 h-3 text-gold-700" /> Email
          </label>
          <input
            type="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#DFD8CA] bg-[#FDF8E7] text-xs text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-gold-500"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-[#1E293B] flex items-center gap-1">
            <Lock className="w-3 h-3 text-gold-700" /> Password
          </label>
          <input
            type="password"
            required
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[#DFD8CA] bg-[#FDF8E7] text-xs text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-gold-500"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-[#1E293B] hover:bg-[#293548] text-[#FDF8E7] text-xs font-semibold transition-colors h-[34px]"
        >
          {mode === 'signin' ? 'Sign In' : 'Create Account'}
        </button>
      </form>

      {error && <p className="text-xs text-rose-700 font-medium">{error}</p>}
    </div>
  );
};
