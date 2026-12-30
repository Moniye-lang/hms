'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Compass,
  Calendar,
  Users,
  Package,
  Sliders,
  ArrowLeft,
  X,
  ShieldCheck,
  History,
  UtensilsCrossed,
} from 'lucide-react';
import { useHotelStore } from '@/store';
import { PortalAuthGate, PortalSignOutButton } from '@/components/auth/PortalAuthGate';
import {
  AdminPwaProvider,
  AdminSidebarAppControls,
} from '@/components/admin/AdminAppControls';

const ADMIN_NAV = [
  { label: 'Overview', href: '/admin', icon: Compass, exact: true },
  { label: 'Reservations', href: '/admin/reservations', icon: Calendar, exact: false },
  { label: 'Staff Reports', href: '/admin/reports', icon: ShieldCheck, exact: false },
  { label: 'Staff Management', href: '/admin/staff', icon: Users, exact: false },
  { label: 'Activity Logs', href: '/admin/logs', icon: History, exact: false },
  { label: 'Menu Manager', href: '/admin/menu', icon: UtensilsCrossed, exact: false },
  { label: 'Stock & Inventory', href: '/admin/inventory', icon: Package, exact: false },
  { label: 'Hotel Maintenance', href: '/admin/maintenance', icon: Sliders, exact: false },
];

export const AdminShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname() || '/admin';
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pendingReportsCount = useHotelStore(
    (s) => s.staffReports.filter((r) => r.status === 'pending').length
  );

  const activeNavItem =
    ADMIN_NAV.find((item) =>
      item.exact ? pathname === item.href : pathname.startsWith(item.href)
    ) ?? ADMIN_NAV[0];

  const renderNavLinks = (onNavigate?: () => void) => (
    <>
      <nav aria-label="Admin navigation" className="flex flex-col gap-1.5">
        {ADMIN_NAV.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-[#1E293B] text-[#FDF8E7] font-semibold shadow-sm'
                  : 'text-[#1E293B] hover:bg-[#FDF8E7]'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-[#E5C158]' : 'text-[#475569]'
                }`}
              />
              <span className="flex-1">{item.label}</span>
              {item.href === '/admin/reports' && pendingReportsCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#D4AF37] text-[#1E293B]">
                  {pendingReportsCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <AdminSidebarAppControls onAction={onNavigate} />

      <div className="pt-4 border-t border-[#E5D8B0] space-y-2">
        <Link
          href="/"
          onClick={onNavigate}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium text-[#334155] hover:text-[#1E293B] hover:bg-[#FDF8E7] transition-colors w-full"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          <span>Back to Public Site</span>
        </Link>
        <PortalSignOutButton className="w-full justify-center py-2" />
      </div>
    </>
  );

  return (
    <PortalAuthGate portal="admin">
      <AdminPwaProvider>
        <div className="min-h-screen bg-[#FDF8E7] text-[#1E293B] flex flex-col lg:flex-row">
          {/* Mobile-First Sticky Top Bar */}
          <header className="lg:hidden sticky top-0 z-40 h-16 bg-[#FBF5DF]/95 backdrop-blur-md border-b border-[#E5D8B0] px-4 flex items-center justify-between gap-3 shadow-sm">
            <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#D4AF37]/60 bg-[#0A0A0A] p-0.5 shadow-sm flex items-center justify-center shrink-0">
                <img
                  src="/logo.png"
                  alt="Paramount Place"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#1E293B] leading-tight truncate">
                  Paramount Admin
                </p>
                <p className="text-[11px] text-[#475569] leading-tight truncate">
                  {activeNavItem.label}
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label="Toggle admin menu"
              aria-expanded={drawerOpen}
              className="p-2 rounded-lg border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] hover:bg-[#E5D8B0]/40 transition-colors"
            >
              {drawerOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                </svg>
              )}
            </button>
          </header>

          {/* Mobile Slide-Over Hamburger Drawer */}
          <AnimatePresence>
            {drawerOpen && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => setDrawerOpen(false)}
                  className="lg:hidden fixed inset-0 z-40 bg-[#1E293B]/45 backdrop-blur-xs"
                />
                <motion.aside
                  initial={{ x: '-100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '-100%' }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                  className="lg:hidden fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-[#FBF5DF] border-r border-[#E5D8B0] p-5 flex flex-col justify-between shadow-2xl overflow-y-auto"
                >
                  <div className="space-y-6">
                    <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E5D8B0]">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#D4AF37]/60 bg-[#0A0A0A] p-0.5 shadow-sm flex items-center justify-center shrink-0">
                          <img
                            src="/logo.png"
                            alt="Paramount Place"
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#1E293B] leading-tight">
                            Paramount Admin
                          </p>
                          <p className="text-[11px] text-[#334155]">
                            Elewuro, Akobo, Ibadan
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDrawerOpen(false)}
                        aria-label="Close admin menu"
                        className="p-1.5 rounded-lg text-[#334155] hover:bg-[#FDF8E7]"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {renderNavLinks(() => setDrawerOpen(false))}
                  </div>
                </motion.aside>
              </>
            )}
          </AnimatePresence>

          {/* Desktop Persistent Sidebar */}
          <aside className="hidden lg:flex lg:w-64 xl:w-72 shrink-0 bg-[#FBF5DF] border-r border-[#E5D8B0] p-6 flex-col justify-between sticky top-0 h-screen overflow-y-auto">
            <div className="space-y-6">
              <div className="flex items-center gap-3 pb-4 border-b border-[#E5D8B0]">
                <div className="w-11 h-11 rounded-xl overflow-hidden border border-[#D4AF37]/60 bg-[#0A0A0A] p-0.5 shadow-sm flex items-center justify-center shrink-0">
                  <img
                    src="/logo.png"
                    alt="Paramount Place"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#1E293B] leading-tight">
                    Paramount Admin
                  </p>
                  <p className="text-[11px] text-[#334155]">Elewuro, Akobo, Ibadan</p>
                </div>
              </div>

              {renderNavLinks()}
            </div>
          </aside>

          {/* Main Content */}
          <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto w-full">
            {children}
          </main>
        </div>
      </AdminPwaProvider>
    </PortalAuthGate>
  );
};
