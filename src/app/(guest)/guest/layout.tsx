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
  Users,
  Sparkles,
  ChevronRight,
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

  // Identify Alexander Vance / resident guest
  const currentStay =
    activeStays.find((s) => s.status === 'active' && (s.guestName?.includes('Vance') || s.roomNumber === '304')) ||
    activeStays.find((s) => s.status === 'active') ||
    activeStays[0];

  const guestName = currentStay?.guestName || 'Alexander Vance';
  const roomNumber = currentStay?.roomNumber || '304';

  // Count active (non-delivered, non-cancelled) orders
  const activeOrdersCount = [...restaurantOrders, ...loungeOrders].filter(
    (o) =>
      (o.guestId === currentStay?.guestId || o.roomNumber === roomNumber) &&
      o.status !== 'delivered' &&
      o.status !== 'served' &&
      o.status !== 'cancelled'
  ).length;

  const navItems = [
    {
      label: 'Stay',
      href: '/guest/dashboard',
      icon: Compass,
      exact: true,
    },
    {
      label: 'Dining',
      href: '/guest/dining',
      icon: UtensilsCrossed,
      exact: false,
    },
    {
      label: 'Lounge',
      href: '/guest/lounge',
      icon: Wine,
      exact: false,
    },
    {
      label: 'Orders',
      href: '/guest/orders',
      icon: Clock,
      exact: false,
      badge: activeOrdersCount > 0 ? activeOrdersCount : undefined,
    },
    {
      label: 'Bills',
      href: '/guest/bills',
      icon: Receipt,
      exact: false,
    },
  ];

  return (
    <div className="min-h-screen bg-navy-950 text-ivory-100 flex flex-col items-center justify-start py-0 sm:py-6 px-0 sm:px-4">
      {/* Mobile Viewport Container */}
      <div className="w-full max-w-md min-h-screen sm:min-h-[844px] bg-charcoal-900 sm:border border-charcoal-800 sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden relative pb-24">
        
        {/* Top Header */}
        <header className="sticky top-0 z-30 w-full bg-charcoal-900/95 backdrop-blur-md border-b border-charcoal-800 px-4 py-3 flex items-center justify-between gap-3 shadow-md">
          {/* Guest Identity & Room Badge */}
          <Link href="/guest/dashboard" className="flex items-center gap-2.5 min-w-0 group">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-gold-400 via-gold-500 to-gold-600 flex items-center justify-center text-charcoal-950 font-bold text-sm shadow-md shrink-0">
              {guestName
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2) || 'AV'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-ivory-50 truncate group-hover:text-gold-300 transition-colors">
                  {guestName}
                </span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-gold-500/20 text-gold-400 font-mono font-bold border border-gold-500/30">
                  VIP
                </span>
              </div>
              <span className="text-[11px] text-charcoal-300 flex items-center gap-1">
                Room <strong className="text-gold-400 font-mono">{roomNumber}</strong>
              </span>
            </div>
          </Link>

          {/* Access Code Pill */}
          <div className="shrink-0">
            <AccessCodeWidget variant="pill" stay={currentStay} />
          </div>
        </header>

        {/* Page Content with safe bottom padding */}
        <main className="flex-1 flex flex-col p-4 overflow-y-auto">
          {children}
        </main>

        {/* Bottom Mobile Navigation Bar */}
        <nav
          aria-label="Guest portal navigation"
          className="fixed sm:absolute bottom-0 left-0 right-0 max-w-md mx-auto z-40 bg-charcoal-950/95 backdrop-blur-lg border-t border-charcoal-800 px-2 py-2 flex items-center justify-around shadow-2xl"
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
                className={`relative flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-all duration-200 ${
                  isActive
                    ? 'text-gold-400 font-bold scale-105'
                    : 'text-charcoal-400 hover:text-ivory-100'
                }`}
              >
                <div className="relative">
                  <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5] text-gold-400' : 'stroke-2'}`} />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-gold-500 text-charcoal-950 font-bold text-[10px] flex items-center justify-center animate-pulse">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className={`text-[10px] mt-1 tracking-tight ${isActive ? 'text-gold-400 font-semibold' : ''}`}>
                  {item.label}
                </span>
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-gold-400 mt-0.5 shadow-gold-glow animate-fade-in" />
                )}
              </Link>
            );
          })}
        </nav>

      </div>
    </div>
  );
}
