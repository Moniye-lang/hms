'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Sliders, X, ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useHotelStore } from '@/store';
import { PortalAuthGate, PortalSignOutButton } from '@/components/auth/PortalAuthGate';

export default function MenuAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const isAdmin = useHotelStore((s) => s.currentRole === 'owner_admin');

  return (
    <PortalAuthGate portal="menu_admin">
      <div className="min-h-screen flex flex-col bg-[#FDF8E7] text-[#1E293B] font-sans">
        {/* Mobile-First Top Header */}
        <header className="sticky top-0 z-40 bg-[#FDF8E7]/95 backdrop-blur-md border-b border-[#E5D8B0] shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
            <Link href="/menu-admin" className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#D4AF37]/60 bg-[#0A0A0A] p-0.5 shadow-sm flex items-center justify-center shrink-0">
                <img src="/logo.png" alt="Paramount Place" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#1E293B] leading-tight truncate">
                  Menu Admin
                </p>
                <p className="text-[11px] text-[#475569] leading-tight truncate">
                  Paramount Place · Live Dishes, Drinks &amp; Pricing
                </p>
              </div>
            </Link>

            {/* Desktop Right Links */}
            <div className="hidden md:flex items-center gap-3 shrink-0">
              <Badge variant="gold" size="sm">
                Menu Admin Portal
              </Badge>
              <Link
                href="/menu"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#334155] hover:text-[#1E293B] hover:bg-[#FBF5DF] transition-colors"
              >
                <span>View Live Menu</span>
                <ArrowRight className="w-3.5 h-3.5 text-gold-700" />
              </Link>
              {isAdmin && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#334155] hover:text-[#1E293B] hover:bg-[#FBF5DF] transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-gold-700" />
                  <span>Admin</span>
                </Link>
              )}
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#334155] hover:text-[#1E293B] hover:bg-[#FBF5DF] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Public Site</span>
              </Link>
              <PortalSignOutButton />
            </div>

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Toggle Menu Admin navigation"
              className="md:hidden p-2 rounded-lg border border-[#E5D8B0] bg-[#FBF5DF] text-[#1E293B] hover:bg-[#E5D8B0]/40 transition-colors"
            >
              {menuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>

          {/* Mobile Drawer */}
          <AnimatePresence>
            {menuOpen && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => setMenuOpen(false)}
                  className="md:hidden fixed inset-0 top-16 z-30 bg-[#1E293B]/35 backdrop-blur-xs"
                />
                <motion.nav
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="md:hidden absolute top-full left-0 right-0 z-50 border-t border-b border-[#E5D8B0] bg-[#FDF8E7] px-4 py-4 space-y-2 shadow-xl"
                >
                  <div className="pb-2 border-b border-[#E5D8B0] flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-gold-700">
                      Menu Admin Portal
                    </span>
                    <Badge variant="gold" size="sm">
                      Active
                    </Badge>
                  </div>
                  <Link
                    href="/menu-admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-[#1E293B] text-[#FDF8E7] text-sm font-semibold"
                  >
                    <Sliders className="w-4 h-4 text-[#E5C158]" />
                    <span>Live Menu Manager</span>
                  </Link>
                  <Link
                    href="/menu"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-[#1E293B] hover:bg-[#FBF5DF]"
                  >
                    <ArrowRight className="w-4 h-4 text-gold-700" />
                    <span>View Live Menu</span>
                  </Link>
                  {isAdmin && (
                    <Link
                      href="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-[#1E293B] hover:bg-[#FBF5DF]"
                    >
                      <ShieldCheck className="w-4 h-4 text-gold-700" />
                      <span>Admin Dashboard</span>
                    </Link>
                  )}
                  <Link
                    href="/"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-[#334155] hover:bg-[#FBF5DF]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Public Site</span>
                  </Link>
                  <div className="pt-2 border-t border-[#E5D8B0]">
                    <PortalSignOutButton className="w-full justify-center py-2.5" />
                  </div>
                </motion.nav>
              </>
            )}
          </AnimatePresence>
        </header>

        {/* Main Page Content */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </PortalAuthGate>
  );
}
