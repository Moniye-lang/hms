'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useHotelStore } from '@/store';
import {
  Building2,
  UtensilsCrossed,
  Wine,
  Package,
  TrendingUp,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { getRoleLabel } from '@/lib/formatters';
import { PortalAuthGate, PortalSignOutButton } from '@/components/auth/PortalAuthGate';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  roles?: string[];
}

const STAFF_NAV_ITEMS: NavItem[] = [
  {
    href: '/room-staff',
    label: 'Room Management Staff',
    icon: <Building2 className="w-4 h-4" />,
  },
  {
    href: '/stock-staff',
    label: 'Stock Report Staff',
    icon: <Package className="w-4 h-4" />,
  },
  {
    href: '/admin',
    label: 'Admin Dashboard',
    icon: <ShieldCheck className="w-4 h-4" />,
  },
];

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const currentRole = useHotelStore((state) => state.currentRole);
  const currentUser = useHotelStore((state) => state.currentUser);

  const requiredPortal = pathname?.startsWith('/staff/admin')
    ? 'admin'
    : pathname?.startsWith('/staff/inventory')
    ? 'stock_staff'
    : 'room_staff';

  return (
    <PortalAuthGate portal={requiredPortal}>
    <div className="flex flex-col flex-1 min-h-[calc(100vh-4rem)] bg-[#FDF8E7] text-[#1E293B] font-sans">
      {/* Staff Secondary Navigation Bar */}
      <div className="bg-white/95 backdrop-blur-md text-charcoal-900 border-b border-ivory-300 shadow-sm sticky top-16 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 py-2.5 overflow-x-auto no-scrollbar">
            {/* Brand Mark */}
            <div className="flex items-center gap-2.5 shrink-0 pr-3 border-r border-ivory-300">
              <div className="w-12 h-12 rounded-lg overflow-hidden border border-gold-400/50 bg-navy-950 flex items-center justify-center p-0.5 shadow-sm">
                <img src="/logo.png" alt="P" className="w-full h-full object-contain" />
              </div>
              <span className="font-bold text-xs tracking-wider text-charcoal-900 uppercase hidden sm:inline">
                PARAMOUNT PLACE
              </span>
            </div>

            {/* Navigation links */}
            <nav className="flex items-center gap-1 sm:gap-2 shrink-0">
              {STAFF_NAV_ITEMS.map((item) => {
                const isActive = pathname === item.href || (item.href !== '/staff' && pathname?.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${isActive
                      ? 'bg-navy-950 text-ivory-50 font-semibold shadow-sm'
                      : 'text-charcoal-600 hover:text-charcoal-900 hover:bg-[#F4F1EA]'
                      }`}
                  >
                    <span className={isActive ? 'text-gold-400' : 'text-charcoal-500'}>
                      {item.icon}
                    </span>
                    <span className="whitespace-nowrap">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Current Staff Context Indicator */}
            <div className="hidden lg:flex items-center gap-2 shrink-0 text-xs">
              <span className="text-charcoal-500">Operating as:</span>
              <span className="text-charcoal-900 font-semibold">{currentUser.name}</span>
              <Badge variant="gold" size="sm">
                {getRoleLabel(currentRole)}
              </Badge>
              <PortalSignOutButton />
            </div>
          </div>
        </div>
      </div>

      {/* Main Page Content */}
      <div className="flex-1 flex flex-col">{children}</div>
    </div>
    </PortalAuthGate>
  );
}
