'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Lock,
  ShieldCheck,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Eye,
  LogOut,
} from 'lucide-react';

export type PortalKind = 'admin' | 'room_staff' | 'stock_staff';

const PORTAL_META: Record<
  PortalKind,
  { title: string; subtitle: string; envHint: string }
> = {
  admin: {
    title: 'Admin Dashboard Sign In',
    subtitle: 'Authorized hotel management access only.',
    envHint: 'ADMIN_USERNAME and ADMIN_PASSWORD',
  },
  room_staff: {
    title: 'Room Management Staff Sign In',
    subtitle: 'Front desk, room occupancy & transfer verification.',
    envHint: 'ROOM_STAFF_USERNAME and ROOM_STAFF_PASSWORD',
  },
  stock_staff: {
    title: 'Stock Report Staff Sign In',
    subtitle: 'Inventory management, restocks & stock reporting.',
    envHint: 'STOCK_STAFF_USERNAME and STOCK_STAFF_PASSWORD',
  },
};

export function PortalSignOutButton({ className = '' }: { className?: string }) {
  const [signingOut, setSigningOut] = useState(false);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await fetch('/api/portal-auth/logout', { method: 'POST' });
    } finally {
      window.location.reload();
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
  const [configured, setConfigured] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`/api/portal-auth/session?portal=${portal}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setAuthenticated(Boolean(data.authenticated));
        setConfigured(data.configured !== false);
      })
      .catch(() => {
        if (active) setAuthenticated(false);
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [portal]);

  const handleSubmit = async (e: React.FormEvent) => {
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
        if (data.notConfigured) setConfigured(false);
        setError(data.error || 'Invalid credentials.');
        return;
      }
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
              Paramount Place · Restricted Portal
            </span>
            <h1 className="text-xl font-bold text-white mt-1">{meta.title}</h1>
            <p className="text-xs text-[#CBD5E1] mt-1">{meta.subtitle}</p>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-7 space-y-5">
          {!configured && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Portal Credentials Not Set Yet</span>
              </p>
              <p className="leading-relaxed">
                Define <code className="font-mono font-bold">{meta.envHint}</code> in your{' '}
                <code className="font-mono font-bold">.env</code> file (and hosting environment
                variables), then restart the server to sign in.
              </p>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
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
