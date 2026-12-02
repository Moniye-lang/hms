'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useHotelStore } from '@/store';
import { AccessCodeWidget } from '@/components/guest/AccessCodeWidget';
import {
  Compass,
  UtensilsCrossed,
  Wine,
  Clock,
  Receipt,
  ArrowLeft,
} from 'lucide-react';

export default function GuestLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname() || '/guest/dashboard';

  const activeStays = useHotelStore((state) => state.activeStays);
  const restaurantOrders = useHotelStore((state) => state.restaurantOrders);
  const loungeOrders = useHotelStore((state) => state.loungeOrders);

  const currentStay =
    activeStays.find(
      (s) => s.status === 'active' && (s.guestName?.includes('Vance') || s.roomNumber === '204')
    ) ||
    activeStays.find((s) => s.status === 'active') ||
    activeStays[0];

  const guestName = currentStay?.guestName || 'Alexander Vance';
  const roomNumber = currentStay?.roomNumber || '204';

  const activeOrdersCount = [...restaurantOrders, ...loungeOrders].filter(
    (o) =>
      (o.guestId === currentStay?.guestId || o.roomNumber === roomNumber) &&
      o.status !== 'delivered' &&
      o.status !== 'served' &&
      o.status !== 'cancelled'
  ).length;

  const navItems = [
    {
      label: 'Stay Overview',
      shortLabel: 'Stay',
      href: '/guest/dashboard',
      icon: Compass,
      exact: true,
    },
    {
      label: 'In-Room Dining',
      shortLabel: 'Dining',
      href: '/guest/dining',
      icon: UtensilsCrossed,
      exact: false,
    },
    {
      label: 'Lounge & Bar',
      shortLabel: 'Lounge',
      href: '/guest/lounge',
      icon: Wine,
      exact: false,
    },
    {
      label: 'My Orders',
      shortLabel: 'Orders',
      href: '/guest/orders',
      icon: Clock,
      exact: false,
      badge: activeOrdersCount > 0 ? activeOrdersCount : undefined,
    },
    {
      label: 'Bills & Folio',
      shortLabel: 'Bills',
      href: '/guest/bills',
      icon: Receipt,
      exact: false,
    },
  ];

  const initials =
    guestName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2) || 'AV';

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-charcoal-900 flex flex-col lg:flex-row antialiased selection:bg-gold-200 selection:text-charcoal-950">
      {/* Desktop Sidebar Navigation (lg+) */}
      <aside className="hidden lg:flex lg:w-72 xl:w-80 lg:flex-col lg:shrink-0 bg-white border-r border-ivory-300 p-6 justify-between sticky top-0 h-screen">
        <div className="space-y-8">
          {/* Guest Profile Summary */}
          <div className="space-y-4">
            <Link
              href="/guest/dashboard"
              className="flex items-center gap-3 group"
            >
              <div className="w-11 h-11 rounded-full bg-navy-950 text-gold-300 flex items-center justify-center font-bold text-sm tracking-wider shrink-0 border border-gold-400/40">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-charcoal-900 truncate group-hover:text-gold-700 transition-colors">
                  {guestName}
                </p>
                <p className="text-xs text-charcoal-600">
                  Room <strong className="text-gold-700 font-semibold">{roomNumber}</strong> &bull; Paramount Place
                </p>
              </div>
            </Link>

            <div className="pt-1">
              <AccessCodeWidget variant="pill" stay={currentStay} />
            </div>
          </div>

          {/* Vertical Navigation Links */}
          <nav aria-label="Guest desktop navigation" className="space-y-1.5">
            {navItems.map((item) => {
              const isActive = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl text-sm transition-all ${
                    isActive
                      ? 'bg-navy-950 text-ivory-50 font-semibold shadow-sm'
                      : 'text-charcoal-700 hover:text-charcoal-900 hover:bg-[#F4F1EA]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 ${
                        isActive ? 'text-gold-400' : 'text-charcoal-500'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-gold-500 text-navy-950 font-bold text-[11px] flex items-center justify-center">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer link back to hotel site */}
        <div className="pt-6 border-t border-ivory-300 space-y-2">
          <Link
            href="/"
            className="flex items-center gap-2 text-xs text-charcoal-600 hover:text-gold-700 font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Paramount Place</span>
          </Link>
          <p className="text-[11px] text-charcoal-500">Ibadan · Oyo State, Nigeria</p>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen pb-24 lg:pb-0">
        {/* Mobile & Tablet Top Header (< lg) */}
        <header className="lg:hidden sticky top-0 z-30 w-full bg-white/95 backdrop-blur-xl border-b border-ivory-300 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <Link href="/guest/dashboard" className="flex items-center gap-2.5 min-w-0 group">
            <div className="w-9 h-9 rounded-full bg-navy-950 text-gold-300 flex items-center justify-center font-bold text-xs tracking-wider shrink-0 border border-gold-400/40">
              {initials}
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-sm font-bold text-charcoal-900 truncate">
                {guestName}
              </span>
              <span className="text-[11px] text-charcoal-600 flex items-center gap-1">
                Room <strong className="text-gold-700 font-semibold">{roomNumber}</strong> &bull; Paramount Place
              </span>
            </div>
          </Link>

          <div className="shrink-0">
            <AccessCodeWidget variant="pill" stay={currentStay} />
          </div>
        </header>

        {/* Fluid Page Content Container */}
        <main className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-10">
          {children}
        </main>

        {/* Bottom Mobile/Tablet Navigation Bar (< lg) */}
        <nav
          aria-label="Guest portal navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-ivory-300 px-2 py-2 flex items-center justify-around shadow-[0_-8px_24px_rgba(15,23,42,0.06)]"
        >
          {navItems.map((item) => {
            const isActive = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative min-w-[56px] min-h-[48px] flex flex-col items-center justify-center py-1.5 px-2.5 rounded-xl transition-all duration-200 active:scale-95 ${
                  isActive
                    ? 'bg-navy-950 text-ivory-50 font-semibold'
                    : 'text-charcoal-600 hover:text-charcoal-900 hover:bg-[#F4F1EA]'
                }`}
              >
                <div className="relative">
                  <Icon
                    className={`w-5 h-5 ${
                      isActive ? 'text-gold-400' : 'text-charcoal-500'
                    }`}
                  />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-gold-500 text-navy-950 font-bold text-[9px] flex items-center justify-center">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] mt-1 tracking-tight ${
                    isActive ? 'text-ivory-50 font-semibold' : 'text-charcoal-600'
                  }`}
                >
                  {item.shortLabel}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
