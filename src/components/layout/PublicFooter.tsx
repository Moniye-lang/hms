'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';

export const PublicFooter: React.FC = () => {
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (newsletterEmail.trim().includes('@')) {
      setIsSubscribed(true);
      setNewsletterEmail('');
    }
  };

  return (
    <footer className="bg-[#1E293B] text-ivory-200 border-t border-gold-500/20 pt-16 pb-12 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/10">
          {/* Brand & Identity */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 rounded-xl overflow-hidden border border-[#D4AF37]/50 shadow-md bg-[#0A0A0A] flex items-center justify-center p-0.5 shrink-0">
                <img src="/logo.png" alt="PARAMOUNT PLACE" className="w-full h-full object-contain" />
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

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-[#E5C158]">
              Explore Paramount Place
            </h4>
            <ul className="space-y-2 text-xs text-[#FDF8E7]/85">
              <li>
                <Link href="/about" className="hover:text-[#E5C158] transition-colors">
                  About Paramount Place
                </Link>
              </li>
              <li>
                <Link href="/rooms" className="hover:text-[#E5C158] transition-colors">
                  Rooms &amp; Suites
                </Link>
              </li>
              <li>
                <Link href="/dining" className="hover:text-[#E5C158] transition-colors">
                  Restaurant &amp; Lounge
                </Link>
              </li>
              <li>
                <Link href="/gallery" className="hover:text-[#E5C158] transition-colors">
                  Gallery
                </Link>
              </li>
              <li>
                <Link href="/amenities" className="hover:text-[#E5C158] transition-colors">
                  Amenities &amp; Pool
                </Link>
              </li>
              <li>
                <Link href="/booking" className="hover:text-[#D4AF37] transition-colors font-semibold text-[#E5C158]">
                  Book a Room or Suite
                </Link>
              </li>
              <li>
                <Link href="/manage" className="hover:text-[#E5C158] transition-colors">
                  Find My Booking
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#E5C158] transition-colors">
                  Contact &amp; Directions
                </Link>
              </li>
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
                <span>+234 809 000 1400 (24/7 Front Desk)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#E5C158] shrink-0" />
                <span>concierge@paramountplace.ng</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#E5C158] shrink-0 mt-0.5" />
                <span>Check-in: 12:00 PM – 12:00 AM &middot; Check-out: 12:00 PM</span>
              </div>
            </div>
          </div>

          {/* Updates & Offers */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-[0.18em] text-[#E5C158]">
              Offers &amp; Updates
            </h4>
            <p className="text-xs text-[#FDF8E7]/80 leading-relaxed font-light">
              Receive updates on room discounts, poolside events, and dining specials at Paramount Place, Ibadan.
            </p>
            {isSubscribed ? (
              <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Thank you for subscribing to Paramount Place updates.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    placeholder="Enter your email address..."
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-navy-900 border border-white/15 text-white placeholder-white/50 focus:outline-none focus:border-[#E5C158]"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    className="bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] font-bold px-3.5 shrink-0"
                  >
                    Join
                  </Button>
                </div>
                <span className="text-[11px] text-[#FDF8E7]/60 block">
                  No spam — only Paramount Place updates and offers.
                </span>
              </form>
            )}
          </div>
        </div>

        {/* Bottom Legal Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#FDF8E7]/70">
          <p>
            © {new Date().getFullYear()} Paramount Place Hotel &amp; Suites, Elewuro, Akobo, Ibadan. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/booking" className="hover:text-[#E5C158] transition-colors">
              Reservations
            </Link>
            <span>&middot;</span>
            <Link href="/manage" className="hover:text-[#E5C158] transition-colors">
              Manage Booking
            </Link>
            <span>&middot;</span>
            <Link href="/contact" className="hover:text-[#E5C158] transition-colors">
              Contact Us
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
