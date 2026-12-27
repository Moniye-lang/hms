'use client';

import React from 'react';
import Link from 'next/link';
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Sparkles,
} from 'lucide-react';

const FOOTER_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Rooms & Suites', href: '/rooms' },
  { label: 'Restaurant & Lounge', href: '/dining' },
  { label: 'Gallery', href: '/gallery' },
  { label: 'Amenities', href: '/amenities' },
  { label: 'Find Booking', href: '/manage' },
  { label: 'Contact', href: '/contact' },
];

export const PublicFooter: React.FC = () => {
  return (
    <footer className="bg-[#1E293B] text-ivory-200 border-t border-gold-500/20 pt-14 pb-10 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 pb-10 border-b border-white/10">
          {/* Brand & Identity */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 rounded-xl overflow-hidden border border-[#D4AF37]/50 shadow-md bg-[#0A0A0A] flex items-center justify-center p-0.5 shrink-0">
                <img src="/logo.png" alt="PARAMOUNT PLACE" loading="lazy" decoding="async" className="w-full h-full object-contain" />
              </div>
              <div>
                <span className="block font-serif text-lg font-bold tracking-wider text-white uppercase">
                  PARAMOUNT PLACE
                </span>
                <span className="block text-[10px] tracking-widest text-[#E5C158] font-medium uppercase">
                  Hotel &amp; Suites &bull; Ibadan
                </span>
              </div>
            </div>
            <p className="text-xs text-[#FDF8E7]/80 leading-relaxed font-light">
              Modern hospitality in Elewuro, Akobo, Ibadan — Classic, Deluxe, Executive &amp; Balcony Suites with complimentary breakfast, free swimming, free Wi-Fi, and 24/7 power.
            </p>
            <div className="flex items-center gap-2 text-xs text-[#E5C158] font-medium">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Elewuro, Akobo, Ibadan · Oyo State</span>
            </div>
          </div>

          {/* Navigation — Exact Same Labels as Top Navbar */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-[#E5C158]">
              Explore Paramount Place
            </h4>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs text-[#FDF8E7]/85">
              {FOOTER_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="hover:text-[#E5C158] transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Location & Front Desk */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-[#E5C158]">
              Location &amp; Front Desk
            </h4>
            <div className="space-y-2.5 text-xs text-[#FDF8E7]/85">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#E5C158] shrink-0 mt-0.5" />
                <span>Elewuro, Akobo, Ibadan, Oyo State, Nigeria</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#E5C158] shrink-0" />
                <a href="tel:07078819420" className="hover:text-[#E5C158] transition-colors">
                  07078819420 (24/7 Front Desk)
                </a>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#E5C158] shrink-0" />
                <a href="mailto:Paramountplace664@gmail.com" className="hover:text-[#E5C158] transition-colors">
                  Paramountplace664@gmail.com
                </a>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#E5C158] shrink-0 mt-0.5" />
                <span>Check-in: 12:00 PM &middot; Check-out: 12:00 PM</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Legal Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#FDF8E7]/70">
          <p>
            © {new Date().getFullYear()} Paramount Place Hotel &amp; Suites, Elewuro, Akobo, Ibadan. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/rooms" className="hover:text-[#E5C158] transition-colors">
              Rooms &amp; Suites
            </Link>
            <span>&middot;</span>
            <Link href="/manage" className="hover:text-[#E5C158] transition-colors">
              Find Booking
            </Link>
            <span>&middot;</span>
            <Link href="/contact" className="hover:text-[#E5C158] transition-colors">
              Contact
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
