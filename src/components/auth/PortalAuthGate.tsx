'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useHotelStore } from '@/store';
import { PORTAL_AUTHED_EVENT } from '@/components/layout/HotelStateSync';
import {
  Lock,
  ShieldCheck,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Eye,
  LogOut,
  UserCheck,
} from 'lucide-react';

export type PortalKind = 'admin' | 'room_staff' | 'stock_staff' | 'menu_admin';

const PORTAL_META: Record<PortalKind, { title: string; subtitle: string }> = {
  admin: {
    title: 'Admin Dashboard Sign In',
    subtitle: 'Authorized hotel management access only.',
  },
  room_staff: {
    title: 'Room Management Staff Sign In',
    subtitle: 'Front desk, room occupancy & transfer verification.',
  },
  stock_staff: {
    title: 'Stock Report Staff Sign In',
    subtitle: 'Inventory management, restocks & stock reporting.',
  },
  menu_admin: {
    title: 'Menu Admin Sign In',
    subtitle: 'Live restaurant & lounge menu catalog, pricing & imagery.',
  },
};

export function PortalSignOutButton({ className = '' }: { className?: string }) {
  const [signingOut, setSigningOut] = useState(false);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await fetch('/api/portal-auth/logout', { method: 'POST' });
    } finally {
      window.location.replace('/portal-access');
    }
  };

  return (
    <button
      type="button"
      disabled={signingOut}
      onClick={handleLogout}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer disabled:opacity-50 ${className}`}
    >
      <LogOut className="w-3.5 h-3.5" />
      <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
    </button>
  );
}

export function PortalAuthGate({
  portal,
  children,
}: {
  portal: PortalKind;
  children: React.ReactNode;
}) {
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [hasAdmin, setHasAdmin] = useState(true);

  // Sign-in form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-time Admin setup state (only when 0 Admin accounts exist)
  const [setupName, setSetupName] = useState('');
  const [setupUsername, setSetupUsername] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');
  const [showSetupPassword, setShowSetupPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const syncSignedInUserToStore = (
    usernameVal?: string,
    displayNameVal?: string,
    grantedPortal?: PortalKind
  ) => {
    if (!usernameVal) return;
    const effectivePortal = grantedPortal || portal;
    useHotelStore.setState({
      currentRole: effectivePortal === 'admin' ? 'owner_admin' : 'receptionist',
      currentUser: {
        id: usernameVal,
        name: displayNameVal || usernameVal,
        email: usernameVal,
        role: effectivePortal === 'admin' ? 'owner_admin' : 'receptionist',
        department:
          effectivePortal === 'stock_staff'
            ? 'management'
            : effectivePortal === 'menu_admin'
            ? 'restaurant'
            : 'front_desk',
      },
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(PORTAL_AUTHED_EVENT));
    }
  };

  useEffect(() => {
    let active = true;
    fetch(`/api/portal-auth/session?portal=${portal}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const isAuth = Boolean(data.authenticated);
        setAuthenticated(isAuth);
        setHasAdmin(Boolean(data.hasAdmin));
        if (isAuth) {
          syncSignedInUserToStore(data.username, data.displayName, data.portal);
        } else {
          // Defense in depth: clear any revoked cookie and redirect away
          fetch('/api/portal-auth/logout', { method: 'POST' })
            .catch(() => {})
            .finally(() => {
              window.location.replace('/');
            });
          return;
        }
      })
      .catch(() => {
        if (active) {
          setAuthenticated(false);
          window.location.replace('/');
        }
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [portal]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/portal-auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ portal, username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.needsAdminSetup) setHasAdmin(false);
        setError(data.error || 'Invalid credentials.');
        return;
      }
      syncSignedInUserToStore(data.username, data.displayName, data.portal);
      setAuthenticated(true);
    } catch {
      setError('Unable to reach authentication server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUsername = setupUsername.trim();
    const cleanName = setupName.trim() || cleanUsername;
    if (cleanUsername.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (setupPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (setupPassword !== setupConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/portal-auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: cleanName,
          username: cleanUsername,
          password: setupPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not create Admin account.');
        return;
      }
      syncSignedInUserToStore(data.username, data.displayName, 'admin');
      setHasAdmin(true);
      setAuthenticated(true);
    } catch {
      setError('Unable to reach authentication server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-[#FDF8E7] flex flex-col items-center justify-center gap-3 p-6 font-sans text-[#1E293B]">
        <Loader2 className="w-7 h-7 animate-spin text-gold-700" />
        <p className="text-sm text-[#475569]">Verifying portal session...</p>
      </div>
    );
  }

  if (authenticated) {
    return <>{children}</>;
  }

  const meta = PORTAL_META[portal];
  const isFirstTimeAdminSetup = !hasAdmin && portal === 'admin';
  const isWaitingForAdminSetup = !hasAdmin && portal !== 'admin';

  return (
    <div className="min-h-screen bg-[#FDF8E7] flex flex-col items-center justify-center px-4 py-12 font-sans text-[#1E293B]">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E5D8B0] shadow-xl overflow-hidden">
        {/* Luxury Navy Header */}
        <div className="bg-[#1E293B] text-white px-6 py-7 text-center border-b-2 border-[#D4AF37] space-y-3">
          <div className="w-16 h-16 rounded-2xl overflow-hidden border border-[#D4AF37] bg-[#0B0D12] mx-auto p-1 shadow-md">
            <img
              src="/logo.jpg"
              alt="Paramount Place"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#E5C158] block">
              {isFirstTimeAdminSetup
                ? 'Paramount Place · First-Time Setup'
                : 'Paramount Place · Restricted Portal'}
            </span>
            <h1 className="text-xl font-bold text-white mt-1">
              {isFirstTimeAdminSetup ? 'Create Admin Account' : meta.title}
            </h1>
            <p className="text-xs text-[#CBD5E1] mt-1">
              {isFirstTimeAdminSetup
                ? 'Set up the primary Admin login to manage the hotel and create staff accounts.'
                : meta.subtitle}
            </p>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-7 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {isFirstTimeAdminSetup ? (
            <>
              <div className="p-3.5 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] text-xs text-[#334155] space-y-1">
                <p className="font-bold text-[#1E293B] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#B48A1E] shrink-0" />
                  <span>One-Time Admin Setup</span>
                </p>
                <p className="leading-relaxed">
                  Create your primary Admin username and password below. Once signed in, you can
                  create logins for Room Staff and Stock Staff inside{' '}
                  <span className="font-semibold text-[#1E293B]">Staff Management</span>.
                </p>
              </div>

              <form onSubmit={handleAdminSetupSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={setupName}
                    onChange={(e) => setSetupName(e.target.value)}
                    placeholder="e.g. Chinedu Okafor"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                    Admin Username or Email
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    autoComplete="username"
                    value={setupUsername}
                    onChange={(e) => setSetupUsername(e.target.value)}
                    placeholder="e.g. admin or manager@paramountplaceng.com"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                    Password (min 6 characters)
                  </label>
                  <div className="relative">
                    <input
                      type={showSetupPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="Choose a strong password"
                      className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSetupPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#475569] hover:text-[#1E293B] cursor-pointer"
                      aria-label={showSetupPassword ? 'Hide password' : 'Show password'}
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                    Confirm Password
                  </label>
                  <input
                    type={showSetupPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={setupConfirmPassword}
                    onChange={(e) => setSetupConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] py-3 px-5 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Creating Account...</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="w-4 h-4" />
                      <span>Create Admin &amp; Enter Dashboard</span>
                    </>
                  )}
                </button>
              </form>
            </>
          ) : isWaitingForAdminSetup ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] text-xs sm:text-sm text-[#334155] space-y-2">
                <p className="font-bold text-[#1E293B] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#B48A1E] shrink-0" />
                  <span>Admin Setup Needed First</span>
                </p>
                <p className="leading-relaxed">
                  No Admin account has been created yet. Set up the first Admin account on the Admin
                  portal, then create login credentials for Room Staff and Stock Staff under{' '}
                  <span className="font-semibold text-[#1E293B]">Staff Management</span>.
                </p>
              </div>

              <Link
                href="/admin"
                className="w-full min-h-[48px] py-3 px-5 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Go to Admin First-Time Setup</span>
              </Link>
            </div>
          ) : (
            <>
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                    Username or Email
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter assigned username"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#475569] hover:text-[#1E293B] cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] py-3 px-5 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      <span>Sign In</span>
                    </>
                  )}
                </button>
              </form>

              {portal !== 'admin' && (
                <p className="text-[11px] text-[#64748B] text-center leading-relaxed">
                  Need a login or password reset? Contact your hotel Admin to update your portal
                  credentials.
                </p>
              )}
            </>
          )}

          <div className="pt-3 border-t border-[#E5D8B0] text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#1E293B] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Public Site</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
