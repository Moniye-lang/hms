'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Calendar, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface NavItem {
  label: string;
  href: string;
}

const navItems: NavItem[] = [
  { label: 'Overview', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Rooms & Apartments', href: '/rooms' },
  { label: 'Restaurant & Lounge', href: '/dining' },
  { label: 'Gallery', href: '/gallery' },
  { label: 'Amenities', href: '/amenities' },
  { label: 'Contact', href: '/contact' },
];

export const PublicNav: React.FC = () => {
  const pathname = usePathname();

  return (
    <nav className="bg-navy-950 text-ivory-100 border-b border-gold-500/20 py-2.5 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
        {/* Navigation Links */}
        <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto py-1 text-xs">
          {navItems.map((item) => {
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname?.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-1.5 rounded transition-all whitespace-nowrap font-medium ${
                  isActive
                    ? 'bg-gold-500/20 text-gold-400 font-semibold border border-gold-500/30'
                    : 'text-ivory-300 hover:text-white hover:bg-navy-900/60'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Direct Booking CTA */}
        <div className="flex items-center gap-3">
          <Link href="/booking">
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Calendar className="w-3.5 h-3.5" />}
              className="text-xs shadow-sm bg-gradient-to-r from-gold-600 to-gold-500 hover:from-gold-500 hover:to-gold-400 text-charcoal-950 font-semibold border border-gold-400"
            >
              <span>Book a Stay</span>
              <Sparkles className="w-3 h-3 ml-1 text-charcoal-900" />
            </Button>
          </Link>
        </div>
      </div>
    </nav>
  );
};
