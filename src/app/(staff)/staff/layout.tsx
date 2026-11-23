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
  Users,
  Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { getRoleLabel } from '@/lib/formatters';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  roles?: string[];
}

const STAFF_NAV_ITEMS: NavItem[] = [
  {
    href: '/staff/reception',
    label: 'Front Desk',
    icon: <Building2 className="w-4 h-4" />,
  },
  {
    href: '/staff/restaurant',
    label: 'Restaurant & POS',
    icon: <UtensilsCrossed className="w-4 h-4" />,
  },
  {
    href: '/staff/lounge',
    label: 'The Velvet Lounge',
    icon: <Wine className="w-4 h-4" />,
  },
  {
    href: '/staff/inventory',
    label: 'Inventory',
    icon: <Package className="w-4 h-4" />,
  },
  {
    href: '/staff/reports',
    label: 'Reports & Analytics',
    icon: <TrendingUp className="w-4 h-4" />,
  },
  {
    href: '/staff/admin',
    label: 'Staff & RBAC',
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

  return (
    <div className="flex flex-col flex-1 min-h-[calc(100vh-4rem)] bg-ivory-100">
      {/* Staff Secondary Navigation Bar */}
      <div className="bg-navy-950 text-white border-b border-navy-800 shadow-sm sticky top-16 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 py-2.5 overflow-x-auto no-scrollbar">
            {/* Brand Mark */}
            <div className="flex items-center gap-2 shrink-0 pr-2 border-r border-navy-800">
              <div className="w-6 h-6 rounded bg-gradient-to-br from-gold-400 to-gold-600 text-charcoal-950 font-serif font-bold text-xs flex items-center justify-center shadow-sm">
                P
              </div>
              <span className="font-serif font-bold text-xs tracking-wider text-gold-400 uppercase hidden sm:inline">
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
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      isActive
                        ? 'bg-gold-500/20 text-gold-400 border border-gold-500/40 shadow-sm'
                        : 'text-ivory-200 hover:text-white hover:bg-navy-900 border border-transparent'
                    }`}
                  >
                    <span className={isActive ? 'text-gold-400' : 'text-ivory-400'}>
                      {item.icon}
                    </span>
                    <span className="whitespace-nowrap">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Current Staff Context Indicator */}
            <div className="hidden lg:flex items-center gap-2 shrink-0 text-xs">
              <span className="text-ivory-400">Operating as:</span>
              <span className="text-ivory-100 font-semibold">{currentUser.name}</span>
              <Badge variant="gold" size="sm">
                {getRoleLabel(currentRole)}
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {/* Main Page Content */}
      <div className="flex-1 flex flex-col">{children}</div>
    </div>
  );
}
