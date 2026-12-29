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
  UserCheck,
} from 'lucide-react';

/**
 * Private unlisted sign-in gateway for Paramount Place Staff & Admin.
 * Not linked anywhere on the public site and excluded from search crawlers.
 * Direct customer visits to /admin, /room-staff, /stock-staff, or /staff/*
 * are blocked at the server middleware layer before any page loads.
 */
export default function PortalAccessPage() {
  const [checking, setChecking] = useState(true);
  const [hasAdmin, setHasAdmin] = useState(true);

  // Sign-in form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-time Admin setup (only shown when 0 Admin accounts exist)
  const [setupName, setSetupName] = useState('');
  const [setupUsername, setSetupUsername] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');
  const [showSetupPassword, setShowSetupPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/portal-auth/session', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.authenticated && data.redirectTo) {
          window.location.replace(data.redirectTo);
          return;
        }
        setHasAdmin(Boolean(data.hasAdmin));
      })
      .catch(() => {
        // remain on sign-in form
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/portal-auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portal: 'auto',
          username: username.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.needsAdminSetup) setHasAdmin(false);
        setError(data.error || 'Invalid credentials.');
        return;
      }
      window.location.replace(data.redirectTo || '/admin');
    } catch {
      setError('Unable to reach authentication server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUsername = setupUsername.trim();
    const cleanName = setupName.trim() || cleanUsername;
    if (cleanUsername.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (setupPassword.length < 8 || !/[A-Za-z]/.test(setupPassword) || !/\d/.test(setupPassword)) {
      setError('Password must be at least 8 characters and include both a letter and a number.');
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
      window.location.replace('/admin');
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
        <p className="text-sm text-[#475569]">Checking staff session...</p>
      </div>
    );
  }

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
              {!hasAdmin
                ? 'Paramount Place · First-Time Setup'
                : 'Paramount Place · Authorized Personnel'}
            </span>
            <h1 className="text-xl font-bold text-white mt-1">
              {!hasAdmin ? 'Create Primary Admin' : 'Staff & Admin Sign In'}
            </h1>
            <p className="text-xs text-[#CBD5E1] mt-1">
              {!hasAdmin
                ? 'Create your primary Admin account to unlock management and issue staff logins.'
                : 'Sign in with your assigned credentials to open your portal.'}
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

          {!hasAdmin ? (
            <>
              <div className="p-3.5 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] text-xs text-[#334155] space-y-1">
                <p className="font-bold text-[#1E293B] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#B48A1E] shrink-0" />
                  <span>One-Time Admin Setup</span>
                </p>
                <p className="leading-relaxed">
                  No Admin account exists yet. Create your Admin login below — once signed in, you
                  can create logins for Room Staff and Stock Staff inside{' '}
                  <span className="font-semibold text-[#1E293B]">Staff Management</span>.
                </p>
              </div>

              <form onSubmit={handleSetup} className="space-y-4">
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
                    Password (8+ chars, letters &amp; numbers)
                  </label>
                  <div className="relative">
                    <input
                      type={showSetupPassword ? 'text' : 'password'}
                      required
                      minLength={8}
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
                    minLength={8}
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
                      <span>Create Admin &amp; Enter</span>
                    </>
                  )}
                </button>
              </form>
            </>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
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
                    <span>Sign In to Portal</span>
                  </>
                )}
              </button>

              <p className="text-[11px] text-[#64748B] text-center leading-relaxed">
                You will be routed automatically to your assigned portal (Admin, Room Staff,
                Stock Staff, or Menu Admin).
              </p>
            </form>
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
